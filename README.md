# TokenTrim by Meterline

A free, deterministic LLM cost optimizer built for **Meterline**. Describe a
workload in plain English or enter the lines by hand, then get a lever-by-lever
savings plan with no double counting, a shareable public report, and a dynamic
Open Graph card.

- **Free, no login.** The calculator works with zero AI and zero configuration.
- **One AI call, optional.** Plain English is converted into editable workload
  lines; the AI never touches cost math, ranking, or recommendations.
- **Five levers, one strict order.** Model downgrade → prompt caching → batch
  pricing → smart routing → Meterline's assumed flat 20% committed-capacity
  discount.
- **No invented savings.** Under $50/month shows an honest "already efficient"
  state with a price-drop signup; over $1,000/month surfaces the Meterline
  committed-capacity CTA.
- **Private lead data.** Email and company name are stored privately and never
  included in public report payloads, HTML, or OG images.

**Live URL:** [TODO: VERIFY live URL]

## Screenshots and demo

These are placeholders. Replace each one with a real capture or recording from
the deployed app; do not ship with placeholder files.

![Home page with the sample stack and results — TODO: VERIFY](docs/screenshots/01-home-results.png)

![Lever breakdown and per-line savings — TODO: VERIFY](docs/screenshots/02-lever-breakdown.png)

![Public report page and OG card — TODO: VERIFY](docs/screenshots/03-public-report.png)

![Plain-English intake with inferred fields highlighted — TODO: VERIFY](docs/screenshots/04-ai-intake-inferred.png)

**Demo video:** [TODO: VERIFY demo video link]

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16.5.1 (App Router, React 19.3.1) |
| Language | TypeScript 5.9.3, `strict: true` |
| Styling | Tailwind CSS 4.3.5 (no UI template, no component library) |
| Validation | Zod 4.6.7 |
| Tests | Vitest 5.1.2 |
| Persistence | Supabase Postgres via `@supabase/supabase-js` 2.120.1 |
| Email | Resend 6.45.0 |
| OG image | `next/og` (`ImageResponse`) |

Node.js `>=22.12.0` is required by the pinned toolchain (Node 24 is used
locally). The app deploys to Vercel with the standard Next.js preset.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional for the calculator; required for AI + reports
npm run dev                  # http://localhost:3000
```

- **Install:** `npm install` (Node.js `>=22.12.0`).
- **Run locally:** `npm run dev`, then open `http://localhost:3000`.
- **Env vars:** copy `.env.example` to `.env.local` and fill what you need. The
  calculator runs with none; the table below lists every variable.
- **Deploy:** push to a Git remote, import the repo in Vercel with the standard
  Next.js preset, add the env vars, run `supabase/schema.sql`, and set
  `NEXT_PUBLIC_SITE_URL`. Full steps are in "Deployment on Vercel" below.

**It runs without any env vars.** With no `.env.local`:

- The calculator, sample stack, localStorage persistence, cost engine, charts,
  and sample receipt all work.
- `POST /api/intake` returns HTTP 503 with `fallback: "manual"` and the UI shows
  a clear manual-mode banner.
- `POST /api/reports` returns HTTP 503 ("Report storage is not configured").
- `/r/<id>` returns a friendly "temporarily unavailable" page.
- `/r/<id>/opengraph-image` returns a generic TokenTrim card instead of a
  report-specific one.

To enable the full product, follow the environment and Supabase sections
below.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. No variable
without the `NEXT_PUBLIC_` prefix is exposed to the browser; the Supabase
service role key and API keys are server-only.

| Variable | Required for | Notes |
| --- | --- | --- |
| `LLM_API_KEY` | Plain-English intake | Any OpenAI-compatible API key |
| `LLM_BASE_URL` | Plain-English intake | Include the version path, e.g. `https://api.openai.com/v1` |
| `LLM_MODEL` | Plain-English intake | Low-cost, JSON-capable model |
| `SUPABASE_URL` | Intake + reports + public reports | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Intake + reports + public reports | Server-only. Bypasses RLS; never prefix with `NEXT_PUBLIC_` |
| `RESEND_API_KEY` | Report emails | Optional locally; if unset, reports still save and the link is returned |
| `RESEND_FROM_EMAIL` | Report emails | Must use a domain verified in Resend, e.g. `TokenTrim <reports@yourdomain.com>` |
| `NEXT_PUBLIC_SITE_URL` | Links, canonical URLs, OG metadata | No trailing slash. Use the Vercel production URL when deployed |
| `DAILY_LLM_SPEND_CAP_USD` | Daily AI budget | Default `5` |

Optional budget-accounting overrides (not in the required list, documented in
`.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_BUDGET_INPUT_USD_PER_MTOK` | `2` | Budget rate for input tokens (matches catalog mid-tier) |
| `LLM_BUDGET_OUTPUT_USD_PER_MTOK` | `10` | Budget rate for output tokens (matches catalog mid-tier) |
| `IP_HASH_SALT` | built-in fallback | Optional extra salt for hashed rate-limit keys |

### LLM budget accounting

Before each LLM call the server reserves a worst-case cost in
`daily_llm_spend`:

```
reserve = ceil6(8000 prompt tokens x input rate + 800 completion tokens x output rate)
```

With the default $2 / $10 per 1M rates (the catalog's mid-tier rate) this is
`8000 x $2/1M + 800 x $10/1M = $0.024` per request, so about **208 calls per
UTC day** can reserve under the $5.00 daily cap (5 / 0.024 = 208.33). After the call
(including failures), the reservation is settled to the actual token cost
clamped to the reserved amount. If the LLM omits usage, the worst-case amount
is kept, which is conservative. The spend date captured at reservation time is
used for settlement, so a call that crosses UTC midnight still settles the
correct day.

## Supabase setup

1. Create a Supabase project.
2. Open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql).
   It is idempotent and creates:
   - `reports` — private lead fields (`email`, `company_name`, `role`,
     `monthly_spend_band`) plus `workload_json`, `result_json`, and an
     unguessable `slug`.
   - `rate_limits` — persistent fixed-window counters keyed by
     `intake:<ip_hash>` or `report:<ip_hash>`.
   - `daily_llm_spend` — per-UTC-day `reserved_usd` and `actual_usd`.
   - Atomic RPCs: `consume_rate_limit`, `reserve_llm_spend`,
     `settle_llm_spend`.
3. RLS is enabled on all three tables. No `anon` or `authenticated` policies
   exist, and table/function privileges are revoked from `public`, `anon`, and
   `authenticated`. Only `service_role` can read or write.
4. Put the project URL and service role key in `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY`.

Serverless cold starts on Vercel cannot reset rate limits or the daily LLM
spend cap because both live in Postgres. Concurrent requests are serialized by
row locks inside the RPCs.

### Why the cap holds

`reserve_llm_spend` inserts the day's row if needed, then runs a conditional
`UPDATE` that only succeeds while
`reserved_usd + actual_usd + p_amount_usd <= p_daily_cap_usd`. Concurrent
callers wait on the row lock and re-check the predicate. `settle_llm_spend`
releases the reservation and adds actual cost clamped to the reserved amount,
so tracked spend can never exceed the cap.

## Decisions

1. **Groq's cache and batch discounts do not stack; the engine still applies
   them in the required order.** Groq's docs state that prompt-caching and
   batch discounts do not stack. The spec requires cache-then-batch, so a Groq
   line that uses both levers can look slightly more optimistic than Groq's
   real billing. We keep the fixed lever order for every provider and show the
   caveat in the model's batch note and in the UI assumptions instead of
   special-casing one provider.
2. **DeepSeek has two current models, so it has no mid-tier row.** DeepSeek's
   live pricing page lists only DeepSeek V4 Pro (flagship) and DeepSeek V4.1
   Flash (`deepseek-flash`, smallest). Rather than invent a third model to fill
   the mid-tier slot, the catalog records the two real models and documents the
   gap. DeepSeek therefore offers flagship and smallest only.
3. **Routing is often $0 because the Downgrade lever already selects the
   smallest qualifying tier.** The quality-tier rule says a smallest-tier model
   only meets `good_enough`/`cheapest_that_works` on classification and
   summarisation, where it is usually already the cheapest qualifying model. So
   Model downgrade picks it first, the selected model is already smallest-tier,
   and Smart routing has nothing cheaper to move traffic to. Routing only
   applies when the selected model is still flagship or mid-tier and a
   same-provider smallest model also qualifies. The UI explains the $0 honestly
   instead of forcing a routing saving that does not exist.
4. **Quality tiers are a transparent heuristic, not provider benchmarks.** No
   provider publishes per-task quality tiers in its pricing docs. We use one
   deterministic rule (flagship = flagship everywhere; mid = flagship on
   classification/summarisation, mid elsewhere; smallest = mid on those two,
   smallest elsewhere) and keep it in `src/data/models.ts` so it can be
   replaced with real evals per workload.
5. **The AI is optional and never touches the money.** Only plain-English
   intake calls an LLM, and it returns a strictly validated workload draft that
   the user reviews before any calculation. All cost math is pure, deterministic
   TypeScript, so the calculator works with no AI and no env vars, and the same
   workload always gives the same result on the server and the client.
6. **Fail closed on limits, fail open to the manual form.** Rate limits and the
   $5/day LLM cap live in Postgres (not process memory) so Vercel cold starts
   cannot reset them. When storage, the cap, or the LLM is unavailable, intake
   returns `fallback: "manual"` and the manual calculator keeps working.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint 9 with `eslint-config-next` core-web-vitals + TypeScript |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (`vitest run`) |

## Features

### 1. Multi-line workload input

- 6 providers and 17 catalog rows in `src/data/models.ts` (verified
  2026-12-15; every URL and note is in
  [`PRICING_SOURCES.md`](PRICING_SOURCES.md)).
- Per line: label, provider, model, monthly requests, average input/output
  tokens, task type (6 options), quality requirement (3 options), repeated
  prefix share (0–1), and batchable share (0–1).
- Up to 12 lines. Add, duplicate, and remove lines; changing the provider
  switches the model to the first model for that provider.
- Form state persists in `localStorage` under `tokentrim.workload.v1` and is
  re-validated on load.
- One-click sample stack in the intake panel and next to the manual form.
- No login required.

### 2. Plain-English intake — the only LLM call

- `POST /api/intake` accepts `{ "text": "..." }`.
- Enforces a 1500-character limit (Zod + textarea `maxLength`).
- Persistent per-IP rate limit: 10 requests per fixed hour, keyed by
  `intake:<hmac_sha256(ip)>` in Supabase; returns **429** with `fallback:
  "manual"` and `Retry-After`.
- Persistent daily spend cap: reserves before each call and settles after;
  returns **503** with `fallback: "manual"` when the budget is used up.
- 12-second upstream timeout (`AbortController`), `temperature: 0`,
  `max_completion_tokens: 800`, JSON response mode.
- The reply must be strict JSON matching Zod (`intakeDraftSchema`), including
  valid provider/model pairs and an `inferredFields` list per line.
- Every failure (missing env, rate limit, cap, timeout, network, bad HTTP, bad
  JSON, schema error) returns `{ ok: false, fallback: "manual", code, error }`
  and the UI shows a manual-mode banner with a jump to the form.
- The UI renders inferred fields with an amber highlight and "Inferred" badge.
  Nothing is calculated until the user reviews/edits and clicks "Looks right —
  run the numbers". The AI never does cost math, ranking, or recommendations.

The LLM prompt is built from the live model catalog (`buildIntakeSystemPrompt`
in `src/lib/server/llm.ts`) so model IDs cannot drift.

### 3. Deterministic cost engine

`src/lib/cost-engine.ts` is pure and side-effect free. It exports
`runCostEngine`, `listCostForModel`, `postCacheCostForModel`, and
`getEffectivePricing`.

Strict order per line:

1. **Baseline** — exact input + output cost on the current model.
2. **Lever 1, model downgrade** — cheapest model whose documented task-quality
   tier meets the requirement, and only if its list cost is at most the current
   model's (never upgrade). Equal cost keeps the current model.
3. **Lever 2, prompt caching** — computed only on the post-downgrade model,
   using the first-request-write + later-requests-read model. Left off with $0
   if the model has no cache price, no prefix repeats, or caching would not
   lower the bill.
4. **Lever 3, batch pricing** — `post-cache spend × batchableShare × published
   batch discount` on the selected model. $0 when the provider publishes none.
5. **Lever 4, smart routing** — only when the selected model is still flagship
   or mid-tier. Routes the documented share of easy **non-batchable** requests
   to the same provider's smallest qualifying model. Skipped when already
   smallest, no smallest-tier model qualifies, or the saving is not positive.
6. **Lever 5, Meterline committed capacity** — flat 20% of the remainder,
   clearly labeled as Meterline's assumed discount.

Invariant asserted on every line and on the workload total:

```
abs((currentMonthlyUsd - totalSavingsUsd) - optimizedMonthlyUsd) < 1e-6
optimizedMonthlyUsd >= 0
```

Flags:

- `showMeterlineCta = monthlySavingsUsd > 1000`
- `isAlreadyEfficient = monthlySavingsUsd < 50`
- `leadMode = isAlreadyEfficient ? "price_drop" : "report"`

### 4. Results

- Large Current / Optimized / Annual savings metrics in a dark "receipt" panel
  with a headline such as "Keep $X a year."
- Conditional cards: Meterline committed-capacity CTA above $1,000/month;
  an honest "already efficient" notice below $50/month with the price-drop
  signup.
- Per-line card: current model and cost → recommended model and cost → monthly
  and annual savings, a one-sentence deterministic reason, lever chips, the
  assumed routing split when applied, and a Top 3 qualifying options table
  (monthly list price, quality tier, trade-off).
- Accessible lever breakdown: a semantic `<figure>` with a stacked SVG bar
  (`role="img"`, `<title>` + `<desc>`), a proportional bar list with exact
  dollars and shares, a `<details>` data table, the assumed routing split by
  task type, the exact lever order, the cache model, the quality-tier rule,
  and a plain explanation of why nothing is double-counted.

### 5. Lead capture, storage, and abuse protection

- The email form appears only after results are displayed.
- `POST /api/reports` accepts `email`, optional `companyName`, `role`,
  `monthlySpendBand`, hidden `website` honeypot, optional `intent`, and the
  validated `workload`. It is `.strict()` — unknown fields such as a
  client-computed `result` are rejected.
- Recomputes the result server-side with `runCostEngine`; client totals are
  never trusted or stored.
- 32 KB body limit, Zod validation, honeypot check (returns a fake success
  without saving), and persistent per-IP rate limit (20/hour, key `report:…`).
- Saves to Supabase `reports`; generates a 12-character base64url slug from 9
  random bytes (72 bits).
- Sends a Resend email with the public link. If Resend env vars are missing or
  sending fails, it logs safely without the recipient's address and still
  returns the saved slug/URL with `emailSent: false`.

### 6. Public report and OG image

- `GET /r/[id]` is a Server Component that reads only `slug, workload_json,
  result_json, created_at` by slug. `notFound()` is called for malformed or
  missing slugs; storage outages show a friendly "temporarily unavailable"
  card.
- The public payload is rebuilt from an explicit field whitelist. Email,
  company, role, and spend band never appear in the public payload, HTML, or
  OG image. The public page has no lead form and is marked `noindex`.
- `/r/[id]/opengraph-image.tsx` uses `next/og` `ImageResponse` at 1200×630
  with TokenTrim branding, the annual savings figure, and the current →
  optimized monthly comparison. `generateMetadata` wires Open Graph and
  Twitter card metadata; the file-based image applies automatically to both.
  Unknown or unavailable slugs get a generic branded card.

## API summary

| Route | Method | Success | Fallback / errors |
| --- | --- | --- | --- |
| `/api/intake` | `POST` | `200 { ok: true, lines: [...] }` | Always `{ ok: false, fallback: "manual", code, error }`. 400 invalid input, 413 too large, 429 rate limited, 503 unavailable / cap reached / timeout / bad AI output |
| `/api/reports` | `POST` | `201 { ok: true, slug, url, emailSent }` (honeypot: `200 { ok: true, skipped: true, slug: null, url: null, emailSent: false }`) | 400 validation, 413 too large, 429 rate limited, 503 storage unavailable, 500 save/engine failure |
| `/r/[id]` | `GET` | Public HTML report | 404 via `notFound()`; friendly 200 card if storage is unavailable |
| `/r/[id]/opengraph-image` | `GET` | `image/png` 1200×630 | Generic branded PNG for unknown/unavailable slugs |

All API responses use `Cache-Control: no-store`.

## Security and privacy

- No secrets in the repo; `.env.local` is gitignored; only `NEXT_PUBLIC_SITE_URL`
  is public.
- The Supabase service role key and Resend key are read only in `server-only`
  modules.
- Server logs never include email addresses, LLM API keys, IP addresses, or
  upstream response bodies.
- Rate-limit keys use an HMAC-SHA-256 hash of the forwarded client IP, truncated
  to 40 hex characters; raw IPs are not stored.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`) are set in
  `next.config.ts`; `X-Powered-By` is disabled.
- Rendering is React-escaped; no `dangerouslySetInnerHTML` is used.
- The OG image uses only data from the public report lookup; it never sees lead
  fields.

## Accessibility and performance choices

- Semantic landmarks on every page (`header`, `nav`, `main#main`, `footer`),
  one `h1` per page, ordered headings, skip link.
- Every form control has an explicit `<label htmlFor>` binding, hints via
  `aria-describedby`, and visible `:focus-visible` outlines (lime on dark, moss
  on light).
- Async states use ARIA live regions: a polite status region for loading and
  results, `role="alert"` for errors and manual mode, and `role="status"` for
  the AI review banner. Focus moves to the review banner or results heading
  after those actions.
- The SVG chart has `role="img"` with `<title>`/`<desc>`, plus a text bar list
  and a `<details>` data table; no information is conveyed by color alone.
- Tables use `<caption>`, `scope="col"`/`scope="row"`, and a focusable scroll
  region.
- Respects `prefers-reduced-motion`; no web fonts or heavy animation; system
  font stacks; small client bundle (only the calculator and lead form are
  client components).

## Project structure

```
supabase/schema.sql            Idempotent schema + atomic RPCs
src/app/
  page.tsx                     Home: hero, method, calculator
  layout.tsx                   Metadata, viewport, skip link
  globals.css                  Tailwind v4 theme + component classes
  not-found.tsx                404 page
  api/intake/route.ts          The only LLM route (limits, cap, fallback)
  api/reports/route.ts         Lead capture + server recompute + email
  r/[id]/page.tsx              Public report Server Component + metadata
  r/[id]/opengraph-image.tsx   Dynamic 1200x630 OG/Twitter card
src/components/                Server and client UI components
src/data/models.ts             Catalog, prices, tiers, routing shares
src/lib/
  cost-engine.ts               Pure deterministic engine
  schemas.ts                   Zod schemas for API, AI drafts, stored results
  workload.ts                  Defaults, sample, client validation/normalization
  format.ts                    USD / percent formatting
  types.ts                     Shared types
src/lib/server/                Env, Supabase, rate limit, spend, LLM, reports, email (server-only)
tests/cost-engine.test.ts      12 engine tests
tests/schemas.test.ts          7 schema tests
tests/api-routes.test.ts       5 route tests (mocked Supabase/rate limit/spend/LLM)
PRICING_SOURCES.md             Every price source URL + check date + notes
```

## Testing and CI

`.github/workflows/ci.yml` runs `npm ci`, `npm run lint`, `npm run typecheck`,
and `npm test` on every push to `main` and every pull request to `main`.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` runs 24 Vitest tests:

- **Cost engine (12):** baseline token math; downgrade honoring each quality
  requirement with explicit models and prices; never upgrading to a pricier
  model; prompt caching only on the post-downgrade model; caching left off at
  $0; unsupported cache pricing; the non-double-counting invariant across
  lines and the total; <$50 already-efficient state and price-drop lead mode;
  >$1,000 Meterline CTA flag; Meterline 20% applied last; routing shares and
  conditions; determinism, Top 3 options, and trade-offs.
- **Schemas (7):** valid workload and provider/model mismatch; ranges, unknown
  fields, and 12-line limit; 1500-character intake limit; strict AI drafts and
  `inferredFields` de-duplication; report defaults and email normalization;
  bad email, unknown report fields, and bad spend band; stored result
  validation and PII-free public report strictness.
- **API routes (5):** `/api/intake` 400 with `fallback: "manual"` on too-short
  input without touching storage; 503 `fallback: "manual"` when `LLM_API_KEY`
  is missing; 503 `DAILY_CAP_REACHED` when the daily cap is hit (and a
  `$0.024` reservation per call); `/api/reports` 400 for a raw array workload;
  `/api/reports` 200 `skipped: true` for a filled honeypot without saving.

## Deployment on Vercel

1. Push this repository to a Git remote and import it in Vercel.
2. Add all environment variables from the table above in the Vercel project
   settings (Production and Preview as needed).
3. Set `NEXT_PUBLIC_SITE_URL` to the production origin, with no trailing slash.
4. Run `supabase/schema.sql` against the production Supabase project.
5. Verify a sending domain in Resend and set `RESEND_FROM_EMAIL` to an address
   on that domain.
6. Deploy. The API routes declare `runtime = "nodejs"`; `/api/intake` sets
   `maxDuration = 20` so the 12-second LLM timeout plus settlement fits.

### Lighthouse targets

The targets are mobile Performance ≥ 85, Accessibility ≥ 90, and Best Practices
≥ 90 on the **deployed** URL. These must be measured against a real deployment
with Chrome Lighthouse or PageSpeed Insights; they have not been measured in
this workspace because there is no deployed URL or live credentials here.

## Limitations and notes

- **Prices and quality tiers are assumptions.** List prices were checked on
  15 December 2026 and can change. Quality tiers are TokenTrim's documented
  heuristic, not provider benchmarks. See `PRICING_SOURCES.md`.
- **DeepSeek has two current models.** Its official pricing lists only
  DeepSeek V4 Pro and DeepSeek V4.1 Flash, with no separate mid-tier model; the
  catalog records both and does not invent a third.
- **Groq cache and batch discounts do not stack** according to Groq's docs.
  The engine follows the required cache-then-batch order; the caveat is shown
  in the UI.
- **Routing is often $0.** With the documented quality-tier rule, whenever a
  smallest-tier model meets the quality bar it is usually also the cheapest
  qualifying model, so the downgrade lever already picks it. Routing applies
  only when the selected model is still flagship or mid-tier and a
  same-provider smallest model also qualifies; otherwise the UI explains the
  $0.
- **No live end-to-end verification of external services** was possible in
  this workspace (no Supabase, Resend, LLM, or Vercel credentials). The code
  paths exist and degrade safely, but they must be exercised with real
  credentials before launch.
- **Commit history.** Commits for this build were made on 15 December 2026,
  the actual date of the build. The requested span of 5 distinct calendar days
  within 15–21 December 2026 cannot be met honestly without rewriting history
  or faking timestamps, so no timestamps were faked.
