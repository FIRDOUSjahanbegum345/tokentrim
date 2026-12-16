# Tests

TokenTrim uses Vitest 5.1.2. All tests are unit tests: they import the cost
engine, the catalog, the Zod schemas, and the API route handlers. Route tests
mock Supabase, rate limits, spend, reports, and email, so there is no network,
no Supabase, and no browser.

## Run

```bash
npm test        # vitest run
```

Last local run on the checked-in code: **3 files, 24 tests passed**.

Related checks (run in CI too):

```bash
npm run lint        # eslint .
npm run typecheck   # tsc --noEmit
npm run build       # production build
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`,
`npm run typecheck`, and `npm test` on every push to `main` and every pull
request to `main`.

## Test files

- `tests/cost-engine.test.ts` — 12 tests, `describe("TokenTrim cost engine")`
- `tests/schemas.test.ts` — 7 tests, `describe("Zod schemas")`
- `tests/api-routes.test.ts` — 5 tests, `describe("POST /api/intake")` and
  `describe("POST /api/reports")`

## All 24 tests

### `tests/cost-engine.test.ts` (12)

1. **computes the baseline from exact input and output token math** — 100,000
   requests × (2,000 input × $8/1M + 500 output × $40/1M) on `gpt-6.3-astra`
   equals $3,600/month.
2. **downgrade honors each quality requirement and picks the cheapest
   qualifying model** — `must_stay_frontier` → `openai/gpt-oss-120b`
   (flagship, $101.50); `good_enough` → `mistral-small-4-0-26-03` (mid, $60);
   `cheapest_that_works` → `ministral-3-3b-25-12` (smallest, $25). Never above
   current cost; caching and routing are $0 for that line.
3. **never upgrades to a pricier model, even when the current model misses the
   quality bar** — `gpt-6-luna` at $45/month stays; the cheapest good-enough
   chat model costs $60, so the engine keeps Luna, sets `qualityGap: true`,
   downgrade $0, and the reason says it never recommends a pricier model.
4. **applies prompt caching only to the post-downgrade model** — selected
   `openai/gpt-oss-120b` at $101.50 list; 100% repeated prefix gives
   $69.50032 cached cost and $31.99968 caching saving. The saving is not the
   one that caching on the replaced `gpt-6.3-astra` would have produced.
5. **leaves prompt caching off with exactly $0 when it would not lower the
   bill** — one request with a fully repeated prefix; the cache write cannot be
   recovered, so caching is $0 and `cacheNote` mentions "left off".
6. **sets caching to $0 and gives the provider reason when the selected model
   has no cache price** — `ministral-3-3b-25-12` has no cached-input price;
   caching is $0 and `cacheNote` says so.
7. **never double-counts: baseline minus the sum of levers equals optimized** —
   on the three-line sample, `abs((current - total) - optimized) < 1e-6`,
   `optimized >= 0`, the five levers sum to `totalUsd`, line sums equal
   workload sums, and `annualSavingsUsd = monthlySavingsUsd × 12`.
8. **marks under $50/month savings as already efficient and switches to the
   price-drop signup** — `ministral-3-3b-25-12` at $100/month, only Meterline's
   20% applies ($20): `isAlreadyEfficient: true`, `showMeterlineCta: false`,
   `leadMode: "price_drop"`.
9. **sets the Meterline CTA flag when monthly savings are over $1,000** —
   1,000,000 frontier chat requests at $36,000/month; savings > $1,000,
   `showMeterlineCta: true`, `isAlreadyEfficient: false`, `leadMode: "report"`.
10. **applies Meterline's flat 20% only to the remainder after earlier levers** —
    `meterlineUsd` equals 20% of the post-downgrade/cache/batch/routing
    remainder, and optimized equals 80% of it.
11. **documents the routing shares and only routes when a same-provider
    smallest model still qualifies** — `ROUTING_SHARES` is chat 0.35, rag_qa
    0.35, classification_extraction 0.5, summarisation 0.5, code_generation
    0.2, agentic_multistep 0.2. Good-enough chat keeps `mistral-small-4-0-26-03`
    with routing off and $0 because no smallest-tier Mistral model qualifies on
    chat. Wherever routing is applied, the target is same-provider,
    smallest-tier, meets the quality requirement, and the routed share equals
    the task share × (1 - batchable share).
12. **is deterministic and gives each line up to three qualifying options with
    trade-offs** — two runs are deeply equal; lever order has 5 entries;
    assumptions record routing shares and the 0.2 Meterline discount; each line
    has 1–3 options sorted by monthly price, all qualifying, priced by
    `listCostForModel`, each with a trade-off and provider name; every reason
    ends with a period; every catalog model has positive input/output prices and
    a batch discount in `[0, 1)`.

### `tests/schemas.test.ts` (7)

1. **accepts a valid workload and rejects a model from another provider** —
   mismatch fails at `lines[0].modelId` with "Choose a model that belongs to the
   selected provider."
2. **rejects out-of-range numbers, unknown fields, and more than 12 lines** —
   0 requests, fractional input tokens, shares outside `[0, 1]`, unknown
   fields, and 13 lines fail; 12 lines pass.
3. **enforces the 1500-character limit on plain-English intake** — 1500
   characters pass; 1501, too-short text, and unknown fields fail.
4. **validates AI drafts strictly and de-duplicates inferredFields** —
   duplicate `inferredFields` are removed; unknown field names, extra keys,
   provider/model mismatch, and zero lines fail.
5. **applies report defaults, normalizes email, and strips empty optional
   fields** — email is trimmed and lowercased; blank company becomes
   `undefined`; `intent` defaults to `"report"`; optional spend band, website,
   and intent pass through.
6. **rejects bad emails, unknown report fields, and unknown spend bands** — a
   malformed email, a client-sent `result` field, and `"one_million"` all fail.
7. **validates stored cost results and keeps public reports PII-free** —
   `costResultSchema` accepts a real engine result; `publicReportSchema` accepts
   the slug/workload/result shape, rejects leaked `email`/`companyName`, rejects
   a non-numeric current cost, and rejects a short slug.

### `tests/api-routes.test.ts` (5)

1. **`POST /api/intake` returns 400 with `fallback: "manual"` on too-short
   input without touching storage** — `{ text: "hi" }` returns 400
   `INVALID_INPUT`; Supabase, rate limit, and spend reservation are not called.
2. **`POST /api/intake` returns 503 with `fallback: "manual"` when
   `LLM_API_KEY` is missing** — returns 503 `AI_UNAVAILABLE`; no reservation is
   made.
3. **`POST /api/intake` returns 503 with `fallback: "manual"` when the daily
   spend cap is reached** — `reserve_llm_spend` returns `reserved: false`;
   returns 503 `DAILY_CAP_REACHED` and reserves `$0.024` against the `$5` cap.
4. **`POST /api/reports` returns 400 when workload is a raw array instead of
   `{ lines: }`** — returns 400; nothing is saved and storage is not touched.
5. **`POST /api/reports` returns 200 `skipped: true` when the website honeypot
   is non-empty** — returns `{ ok: true, skipped: true, slug: null, url: null,
   emailSent: false }`; Supabase, report save, and email are not called.

## What is not covered by automated tests

Route tests cover validation, missing AI config, daily cap, raw-array workload,
and the honeypot with mocked dependencies. They do not cover live Supabase
RPCs, a real LLM call, Resend email, `/r/[id]`, or the OG image. Live AI,
rate-limit 429, report saving, and Resend sending still need a real end-to-end
check with credentials.
