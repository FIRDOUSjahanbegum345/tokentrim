# Retro

## 1. What went well?

The build went from empty folder to a working app in one session on
2026-12-15. The pure cost engine was the first thing built, and it paid off:
it runs on the client for instant results and on the server to recompute every
saved report. The no-double-count invariant
`abs((current - totalSavings) - optimized) < 1e-6` is asserted inside
`runCostEngine`, not only in tests, so a bad lever calculation fails loudly.
The 19 Vitest tests (12 engine, 7 schema) pin exact dollars, not just "works".

The AI boundary also went well. The LLM only turns plain English into editable
workload fields. It never touches prices, ranking, or recommendations. Every
failure path returns `fallback: "manual"`, and the manual calculator works
with no env vars at all. That made it possible to verify most of the app
locally even without Supabase, Resend, or an LLM key.

The schema work was worth the effort. Strict Zod schemas on the request, AI
reply, report body, stored result, and public payload caught a real bug
(below) before it reached production.

## 2. What did not go well?

The real bug found today: the lead form in `src/components/lead-form.tsx`
posted `workload` as the raw array from state instead of `{ lines: [...] }`.
`reportRequestSchema` is strict and expects an object, so `POST /api/reports`
returned 400 `Invalid input: expected object, received array`. Unit tests
passed because the schema was correct; the client was wrong. The bug showed
up only when the form was driven in a real browser. Fixed by sending
`workload: { lines: workload }`, rebuilding, and retesting: the request now
passes validation and reaches the storage check (503 without Supabase).

The lever chart also caused horizontal overflow on narrow screens. Fixed with
`grid-cols-1` / `min-w-0` guards and checked at 390 px and 298 px.

What else went poorly:

- Nothing was verified against real external services. No Supabase, Resend,
  LLM, or Vercel credentials existed here, so live AI drafting, 429 rate
  limits, the daily-cap 503, report saving, and email sending are untested.
- Lighthouse scores were not measured because there is no deployed URL.
- The requested 5-day commit span cannot be met honestly on a single build
  date. We did not fake timestamps or history.

## 3. What did we learn?

- **Validate before storage.** Checking body size, JSON, schema, and the
  honeypot before touching Supabase made 400, 413, and honeypot responses work
  even with no database. The real flow still rate-limits and reserves spend
  after configuration checks.
- **Put limits in Postgres.** Rate limits and the $5/day LLM cap must survive
  cold starts. A row-locked SQL function is the honest way to make "reserve
  then settle" atomic.
- **Fail closed on limits, fail open to the manual form.** The user should
  never be stuck because AI or storage is down.
- **Browser testing catches contract bugs that unit tests miss.** The strict
  schema was right; the client payload was wrong. A single real form
  submission exposed it.
- **Honest output is a feature.** The <$50 "already efficient" state and the
  $0 routing explanation are better than inventing savings. We also learned
  that assumptions belong next to the number: the UI shows the lever order,
  the quality-tier rule, and the Meterline discount so a user can disagree
  with a specific input instead of distrusting the whole result.
- **Catalog-driven prompts prevent drift.** Building the intake prompt from
  `src/data/models.ts` means a model ID or price change is a one-file edit,
  and the AI can only pick models that have a real price row.

## 4. What would we do differently?

- Write one shared client helper for the report payload and reuse it in the
  form, so the `{ lines }` contract lives in one place.
- Add a route-level test for `POST /api/reports` with a fake Supabase client
  and a mocked `runCostEngine`, so request-shape bugs fail in CI.
- Build the lead form right after the results panel and exercise it in the
  browser in the same step, instead of testing it last.
- Create the CI workflow and the planning/measurement docs in the same pass as
  the code, not after.
- Plan the external-service setup (Supabase project, Resend domain, Vercel
  project) before the build day so live paths can be verified on day one.
- Keep the model catalog check scripted, so the quarterly re-check in
  `PRICING_SOURCES.md` starts from a diff of model IDs and prices rather than
  a manual read of six pricing pages.
- Write the `[TODO: VERIFY]` placeholders for screenshots, the live URL, and
  the demo video before coding, so the launch checklist is visible from the
  first commit.

## 5. What happens next?

The open risks are all about unverified live paths. Next steps, in order:

1. Create the Supabase project, run `supabase/schema.sql`, and fill
   `.env.local` from `.env.example`.
2. Verify a Resend sending domain and set `RESEND_FROM_EMAIL`.
3. Deploy to Vercel with all env vars and `NEXT_PUBLIC_SITE_URL`.
4. Test end to end: AI draft with inferred-field review, 429 rate limit,
   daily-cap 503, report save, Resend email, `/r/[id]`, and the OG image with a
   real slug.
5. Run mobile Lighthouse on the deployed URL against the targets
   (Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90).
6. Fill Day 2–6 of `BUILD_LOG.md` with real activity and real dates.
7. Use `GTM.md`, `METRICS.md`, and `UNIT_ECONOMICS.md` to start the first
   100-user push; replace every `[TODO: VERIFY]` and mocked item with real
   data.
8. Capture the real screenshots and demo video for `README.md`, and replace
   the mocked social proof in `LANDING_COPY.md` or remove it.
9. Replace the assumed take rate and deal size in `UNIT_ECONOMICS.md` with
   Meterline's real numbers.
