# Metrics

## North Star metric

**Complete reports per week:** a workload submitted, results shown, and an
email captured for the report or price-drop list.

Why this one: it measures both halves of the value loop. The user got a real
answer (results were computed from a valid workload), and Meterline got a real
lead with consent. Visits, clicks, and sample loads do not show whether the
product worked. Complete reports do. It also ties directly to the funnel in
`UNIT_ECONOMICS.md` (complete reports → emails → calls → customers).

## Three input metrics

1. **Report completion rate** — complete reports with results ÷ intake
   sessions started (sample or manual). Shows whether the form is clear enough
   for people to finish. Watch which line field causes drop-off.
2. **Email capture rate** — emails captured ÷ completed reports. Shows whether
   the result feels worth handing over an email for. Split by the two modes:
   "report" (savings ≥ $50) and "price_drop" (savings < $50).
3. **AI intake success rate** — valid drafts returned ÷ `/api/intake`
   requests, with 429 and 503 cap/timeout counts broken out. Shows whether the
   one AI feature is reliable and whether the daily $5 cap is too low or high.

## What to instrument first

Before adding any third-party analytics:

1. **Server-side events in the API routes** (no PII): count `/api/intake`
   responses by code (`ok`, `INVALID_INPUT`, `RATE_LIMITED`,
   `DAILY_CAP_REACHED`, `AI_TIMEOUT`, `INVALID_AI_OUTPUT`, `INTAKE_UNAVAILABLE`)
   and `/api/reports` responses by status (`201`, `400`, `429`, `503`, `500`).
2. **Aggregate counters from Supabase:** rows in `reports` per day, split by
   `intent` (`report` vs `price_drop`) and by savings band (using
   `result_json`), plus `daily_llm_spend` (`reserved_usd`, `actual_usd`).
3. **Client events without PII:** intake started, sample stack loaded, results
   shown, email form submitted, Meterline CTA clicked, AI review abandoned.
   Event names only; no workload values, no email addresses.
4. **No DAU.** Daily active users rewards return visits, not value. Track
   completed reports and the funnel instead.

## Pivot threshold

Review at week 8 after launch.

- **Continue** if: 150+ complete reports/week, email capture ≥ 10%, at least
  3 calls booked/week, and at least 1 Meterline-qualified opportunity per
  month.
- **Adjust the message, not the product** if traffic is high (1,000+ completed
  reports) but email capture is under 5%: the result is not valued enough.
- **Pivot** if, after 8 weeks and at least 800 completed reports total, email
  capture is under 4% OR fewer than 2 calls booked per month OR zero paying
  Meterline customers in 12 weeks. In that case, stop optimizing the public
  calculator and test a narrower offer: a paid manual audit for teams over
  $5,000/month LLM spend, with the calculator kept as the top of the funnel.

All target values are starting assumptions. Replace them with real data after
the first 30 days.
