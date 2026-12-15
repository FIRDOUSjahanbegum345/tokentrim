# Build Log

Six-day structure. Day 1 is the real build day. Days 2–6 are blank templates
to fill in as the work happens. Replace `[TODO: VERIFY]` only with real dates
and real work; do not backfill invented activity.

## Day 1 — 2026-12-15

**Hours worked:** [TODO: VERIFY exact hours] (single working session on
2026-12-15)

**Shipped today:**

- Scaffolded the Next.js 16.5.1 app in `tokentrim/` with TypeScript
  `strict: true`, Tailwind CSS 4.3.5, ESLint 9, and Vitest 5.1.2. Commit
  `ce45ff2`.
- Added the six-provider, 17-model catalog in `src/data/models.ts` with prices
  checked on 2026-12-15 and every source URL recorded in `PRICING_SOURCES.md`.
  DeepSeek has only two current models, so no mid-tier row was invented. Commit
  `ece7494`.
- Implemented the pure deterministic five-lever cost engine in
  `src/lib/cost-engine.ts`: Baseline → Downgrade → Caching → Batch → Routing →
  Meterline 20%, with the `abs((current - totalSavings) - optimized) < 1e-6`
  and `optimized >= 0` invariants asserted per line and on the total. Commit
  `6af732f`.
- Wrote `supabase/schema.sql` with `reports`, `rate_limits`, `daily_llm_spend`,
  RLS, service-role-only grants, and the atomic RPCs `consume_rate_limit`,
  `reserve_llm_spend`, and `settle_llm_spend`. Commit `80f84e6`.
- Built `POST /api/intake` (1500-character limit, 10/hour per hashed IP, $5/day
  reserve/settle cap, 12-second timeout, strict Zod parsing of the AI reply,
  always `fallback: "manual"` on failure) and `POST /api/reports` (strict
  validation, 32 KB body, honeypot, 20/hour per IP, server-side recompute,
  Supabase save, best-effort Resend email). Commit `746b235`.
- Built the home page and multi-line calculator: add, duplicate, and remove
  lines, provider/model switching, `localStorage` persistence under
  `tokentrim.workload.v1`, sample stack, and the plain-English panel with
  editable inferred fields and a manual-mode banner. Commit `44a42be`.
- Built the results view: Current / Optimized / Annual metrics, per-line cards
  with a deterministic reason and Top 3 options, an accessible SVG lever chart
  with a data table and no-double-count explanation, the >$1,000 Meterline CTA,
  and the <$50 "already efficient" price-drop state. Commit `07274a5`.
- Added the post-results lead form, `/r/[id]` Server Component with a
  PII-free public payload, and the dynamic 1200×630 OG image via `next/og`.
  Commit `1f8b3c7`.
- Added 19 Vitest tests: 12 cost engine tests and 7 schema tests. Commit
  `7c5d9d9`. Wrote `README.md` and `PRICING_SOURCES.md`. Commit `5b08e3d`.
- Verified locally: `npm run lint`, `npm run typecheck`, `npm test` (19 passed),
  and `npm run build` all passed. Ran the production build at
  `http://127.0.0.1:3100/` and checked the calculator, sample stack, mobile
  widths 390 px and 298 px, localStorage restore, intake fallback, intake
  validation errors, honeypot, `/r/[id]` 404, and the generic OG PNG.

**Real bug found and fixed today:**

- The lead form in `src/components/lead-form.tsx` sent the workload as the raw
  array from state, so the browser request was `workload: [ ... ]`.
  `reportRequestSchema` expects `workload: { lines: [ ... ] }` and is strict,
  so `POST /api/reports` returned 400
  `Invalid input: expected object, received array`. Fixed the component to send
  `workload: { lines: workload }`, rebuilt, and retested. The request then
  passed validation and reached the storage check (503 without Supabase).
- The lever chart grid caused horizontal overflow on narrow screens. Fixed
  with `grid-cols-1` / `min-w-0` guards and rechecked at 390 px and 298 px.

**Learned:** Server-side limits must fail closed, but the product must fail
open to the manual form. Validating the request before checking storage made
400, 413, and honeypot responses work without Supabase. The cost engine is
easier to trust when the no-double-count invariant is an assertion, not only a
test. Keeping the AI out of the math removed a whole class of wrong answers.

**Stuck on:** No Supabase, Resend, LLM, or Vercel credentials were available,
so live AI drafting, the 429 rate limit, the daily-cap 503, report saving,
Resend email, and a real-slug report and OG image are not yet exercised. No
deployed URL, so mobile Lighthouse scores are not measured yet. The requested
5-day commit span cannot be met honestly on the real build date (2026-12-15).

**Tomorrow:** [TODO: VERIFY — after committing CI and docs] Deploy to Vercel,
run `supabase/schema.sql` on a real project, add env vars, verify Resend
sending domain, test the live AI and report paths end to end, and run mobile
Lighthouse on the deployed URL.

## Day 2 — [TODO: VERIFY date]

**Hours worked:** [TODO: VERIFY]

**Shipped today:** [TODO: VERIFY]

**Learned:** [TODO: VERIFY]

**Stuck on:** [TODO: VERIFY]

**Tomorrow:** [TODO: VERIFY]

## Day 3 — [TODO: VERIFY date]

**Hours worked:** [TODO: VERIFY]

**Shipped today:** [TODO: VERIFY]

**Learned:** [TODO: VERIFY]

**Stuck on:** [TODO: VERIFY]

**Tomorrow:** [TODO: VERIFY]

## Day 4 — [TODO: VERIFY date]

**Hours worked:** [TODO: VERIFY]

**Shipped today:** [TODO: VERIFY]

**Learned:** [TODO: VERIFY]

**Stuck on:** [TODO: VERIFY]

**Tomorrow:** [TODO: VERIFY]

## Day 5 — [TODO: VERIFY date]

**Hours worked:** [TODO: VERIFY]

**Shipped today:** [TODO: VERIFY]

**Learned:** [TODO: VERIFY]

**Stuck on:** [TODO: VERIFY]

**Tomorrow:** [TODO: VERIFY]

## Day 6 — [TODO: VERIFY date]

**Hours worked:** [TODO: VERIFY]

**Shipped today:** [TODO: VERIFY]

**Learned:** [TODO: VERIFY]

**Stuck on:** [TODO: VERIFY]

**Tomorrow:** [TODO: VERIFY]
