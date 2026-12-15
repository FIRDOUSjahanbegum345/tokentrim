# TokenTrim Architecture

TokenTrim is a Next.js App Router app. The browser runs the deterministic cost
engine for instant results. The server owns the only LLM call, lead storage,
rate limits, the daily AI budget, public reports, and Open Graph images.

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (React 19 client components)"]
    UI["Calculator + workload lines"]
    LS["localStorage<br/>tokentrim.workload.v1"]
    RES["Results, lever chart,<br/>lead form"]
    UI <--> LS
    UI --> RES
  end

  subgraph Vercel["Next.js 16 on Vercel (Node.js runtime)"]
    PAGE["Server Components<br/>/ , /r/[id]"]
    OG["/r/[id]/opengraph-image<br/>next/og ImageResponse"]
    API_I["POST /api/intake"]
    API_R["POST /api/reports"]
    ENGINE["cost-engine.ts<br/>pure, deterministic"]
    SCHEMA["Zod schemas"]
    PAGE --> ENGINE
    API_R --> SCHEMA
    API_R --> ENGINE
    API_I --> SCHEMA
  end

  subgraph Data["External services"]
    DB[("Supabase Postgres<br/>reports, rate_limits,<br/>daily_llm_spend")]
    LLM["OpenAI-compatible LLM<br/>one call per intake"]
    MAIL["Resend<br/>report email"]
  end

  UI -- "POST text (max 1500 chars)" --> API_I
  API_I -- "rate limit + reserve cap" --> DB
  API_I -- "JSON draft, 12s timeout" --> LLM
  API_I -- "settle spend" --> DB
  API_I -- "draft lines or fallback: manual" --> UI
  RES -- "POST workload + email" --> API_R
  API_R -- "rate limit + save report" --> DB
  API_R -- "public link, best effort" --> MAIL
  API_R -- "slug + url" --> RES
  PAGE -- "public fields by slug" --> DB
  PAGE -. "metadata" .-> OG
  OG -- "public fields by slug" --> DB
```

## Plain-English-to-report data flow

1. **Input.** The user types up to 1500 characters or loads the sample stack.
   The browser sends `{ "text": "..." }` to `POST /api/intake`.
2. **Validate first.** The route checks body size (8 KB), JSON, and
   `intakeRequestSchema` (10 to 1500 characters, strict) before touching
   storage. Bad input returns 400 with `fallback: "manual"` even when Supabase
   is down.
3. **Guard.** When Supabase is configured, the route hashes the client IP with
   HMAC-SHA-256 and calls `consume_rate_limit` (10/hour, key `intake:<hash>`).
   Then it reserves the worst-case LLM cost with `reserve_llm_spend` against
   the daily cap.
4. **One LLM call.** `callIntakeLlm` sends the catalog-built system prompt and
   the user text to an OpenAI-compatible chat endpoint with
   `temperature: 0`, `max_completion_tokens: 1200`, JSON response mode, and a
   12-second `AbortController` timeout. The prompt tells the model to extract
   workload lines and never to calculate costs or recommend models.
5. **Strict parse.** `parseIntakeDraft` strips markdown fences, takes the
   outermost JSON object, and validates it with `intakeDraftSchema` (strict,
   valid provider/model pairs, `inferredFields` de-duplicated). Any failure
   returns `{ ok: false, fallback: "manual" }`.
6. **Settle.** A `finally` block calls `settle_llm_spend` with the spend date
   captured at reservation. Actual cost is clamped to the reserved amount.
7. **Review before math.** The browser shows the draft as editable workload
   lines with inferred fields highlighted. Nothing is calculated until the user
   clicks "Looks right — run the numbers".
8. **Deterministic result.** `runCostEngine(workload)` applies Baseline →
   Downgrade → Caching → Batch → Routing → Meterline 20%, asserts
   `abs((current - totalSavings) - optimized) < 1e-6`, and returns per-line
   results, Top 3 options, flags, and assumptions.
9. **Report + lead.** The lead form (shown only after results) posts the email,
   optional company/role/spend band, honeypot, and the workload to
   `POST /api/reports`. The server validates (32 KB body, strict schema),
   checks the honeypot, rate-limits at 20/hour per IP, **recomputes the result
   itself**, saves the row with a random 12-character slug, and sends the link
   with Resend (best effort).
10. **Public report + OG.** `GET /r/[id]` selects only `slug, workload_json,
    result_json, created_at` by slug, rebuilds a strict PII-free payload, and
    renders the report. `/r/[id]/opengraph-image` renders the same public data
    as a 1200×630 PNG with `next/og`.

## Stack justification

| Choice | Why |
| --- | --- |
| Next.js App Router + React Server Components | Public reports can render on the server and stay small; the calculator is the only large client island. File-based OG image and API routes live in one deployable. |
| TypeScript `strict: true` + Zod 4 | The cost engine, API bodies, AI drafts, stored results, and public payload all share types and runtime checks. Strict Zod rejects extra or private fields. |
| Tailwind CSS 4, no component library | No template look, no heavy client bundle, and no closed-source UI dependency. |
| Pure `cost-engine.ts` | No I/O, no randomness, no clock. It runs on the client for instant results and on the server for trusted reports, and tests can pin exact dollars. |
| Supabase Postgres (service role only) | Rate limits and the daily spend cap must survive serverless cold starts. Row-locked SQL functions make increment and reservation atomic. RLS plus revoked grants means only the server key can read leads. |
| Resend | Small dependency, plain email API. Missing or failing email never blocks report creation. |
| Vitest | Fast unit tests for the engine invariants and schema contracts; no browser needed. |

## LLM cost and latency bounds

- **One LLM call per intake**, and only in `POST /api/intake`. Report creation,
  public reports, and OG images never call an LLM.
- **Input bound:** 1500 characters of user text plus a fixed system prompt
  built from the 17-row catalog.
- **Output bound:** `max_completion_tokens: 1200`.
- **Budget reservation:** `worstCaseRequestCostUsd` reserves
  `8000 input tokens × $30/1M + 1200 output tokens × $180/1M = $0.456` per
  request (rates overridable with `LLM_BUDGET_INPUT_USD_PER_MTOK` and
  `LLM_BUDGET_OUTPUT_USD_PER_MTOK`). The $30 / $180 rates cover the most
  expensive models in the catalog, so actual usage at the budget rates cannot
  exceed the reservation.
- **$5/day cap in Supabase:** `reserve_llm_spend` only updates the day's row
  while `reserved_usd + actual_usd + amount <= 5`. The row lock serializes
  concurrent callers. At $0.456 per request, at most **10 calls per UTC day**
  can reserve under the $5 default cap; request 11 gets HTTP 503 with
  `code: "DAILY_CAP_REACHED"` and `fallback: "manual"`.
- **Settlement:** after the call (success or failure), the reservation is
  released and actual token cost is added, clamped to the reservation. If the
  provider omits usage, or the call times out or returns unreadable output, the
  worst-case amount stays as actual spend (conservative). A call that crosses
  UTC midnight settles the date returned at reservation.
- **Latency:** LLM timeout is 12 s. `/api/intake` sets `maxDuration = 20` so
  the timeout plus settlement fits. Every other route is a short DB query, the
  pure engine, or one email call.
- **Abuse bound:** 10 intake requests per hour per hashed IP, on top of the
  $5/day global cap. Cheapest defence: even a distributed attack can spend at
  most $5/day.

## Scaling plan for 10,000 reports/day

10,000 reports/day is about 0.12 writes/second on average with modest peaks.

1. **Report writes:** one insert into `reports` per report. Keep the existing
   `reports_created_at_idx`; add a partial or composite index on
   `(slug)` only if lookup plans change (slug is already unique). Use Supabase
   Supavisor transaction pooling for serverless connections.
2. **Reads:** `/r/[id]` is a single indexed lookup by slug. Put a CDN cache in
   front of public report HTML once lead-latency allows (reports are
   immutable), and cache the OG PNG by slug at the edge so social crawlers do
   not re-render on every hit.
3. **Rate limits:** `rate_limits` grows by one row per active IP per window.
   Schedule the documented cleanup (`window_start < now() - 2 days`) hourly via
   pg_cron. Hash keys are already bounded in size.
4. **LLM budget:** the $5/day cap stays the hard ceiling. At 10,000 reports/day
   only a small fraction start with AI intake, and each intake is capped at 10
   per IP per hour. If AI intake becomes a bottleneck, raise
   `DAILY_LLM_SPEND_CAP_USD` deliberately or add a queue; do not move the cap
   into process memory.
5. **Email:** Resend sends at report-creation time. If volume grows, batch or
   queue sends and keep email failures non-blocking; the report link is already
   returned by the API.
6. **Compute:** API routes are stateless on Vercel; scale horizontally with no
   session state. The only shared state is Postgres.
7. **Cost watch:** monitor `daily_llm_spend` (`reserved_usd`, `actual_usd`),
   report insert rate, 429/503 counts, and email failure logs. Alert on
   settlement failures and on `reports` write errors.
8. **When to split:** if PDF/CSV export or per-account history is added, move
   report rendering to a background job and keep this request path for
   persistence and links.
