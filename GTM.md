# Go-To-Market (GTM) Plan

## Who we are selling to

**Exact job title:** Staff Engineer, Principal Engineer, or Head of AI /
Platform Engineering at a **Series A–C B2B SaaS company** (about 50–500
employees) with a live LLM feature in production.

**Why this person:** they own the model choice and the API keys, and can try
a free calculator without legal or finance approval.

**Qualification signal:** spend above $1,000/month for LLM inference. Below
that, TokenTrim shows "already efficient" and the sales conversation is small.

## Trigger moment

Reach this person in the week after one of these moments:

1. **The invoice jumps.** A new feature, higher traffic, or a model price
   change raises the monthly LLM bill by 30% or more.
2. **A budget review.** Finance asks for a forecast or wants to cut AI spend
   next quarter.
3. **A new model release or price cut.** The team needs a number, not a vibe.
4. **A fundraise or board deck.** The team must show cost discipline.
5. **Before a committed-capacity renewal.** Meterline's 20% assumed discount
   becomes a concrete lever when a contract is up for review.

## Where to reach them (specific channels, $0 budget)

- **Communities:** Hacker News (Show HN, plus LLM-cost threads), r/LocalLLaMA
  and r/MachineLearning, the Latent Space Discord, the MLOps Community Slack,
  and the OpenAI and Anthropic developer forums. [TODO: VERIFY current invite
  links before posting.]
- **Newsletters:** pitch a short guest item or "how to cut your LLM bill"
  teardown to Latent Space, The Batch, Ben's Bites, TLDR AI, and The Pragmatic
  Engineer. [TODO: VERIFY submission policies.]
- **X lists:** follow an "AI infra / LLM cost" list with builders such as
  Simon Willison, Swyx, and Hamel Husain plus provider accounts. Reply with a
  specific breakdown, not a link. [TODO: VERIFY handles and lists.]
- **Direct:** warm intros through Meterline's network, founder Slack groups,
  and indie-hacker alumni channels.

## First 100 users in 30 days with $0 budget

A "user" is someone who completes a workload and sees results.

1. **Days 1–3 — Seed 20 targets.** Find 20 companies with public LLM features.
   Send a 3-line note: "I built a free calculator that shows which of the five
   levers saves the most on your LLM bill. No signup to try." Ask for one reply.
2. **Days 4–10 — Weekly teardown post.** Publish one public breakdown a week:
   "We modeled a 120k-request/month support bot. Here is how each lever
   changes the bill." Post to Hacker News, r/LocalLLaMA, and X, with a link to
   the calculator.
3. **Days 11–20 — Show HN.** Post "Show HN: TokenTrim – free deterministic
   LLM cost optimizer". Lead with the honest parts: no login, no AI in the
   math, it says when you are already efficient, and routing is often $0
   because downgrade already picked the small model.
4. **Days 21–30 — Calls.** Offer 10–15 minute calls to read reports aloud.
   Record notes in `CUSTOMER_CONVERSATIONS.md` (no fabricated quotes).
5. **Referral loop:** every public `/r/[id]` report has a "Run your own
   numbers" link. No email is shown on it, so sharing is safe.

Target: 100 completed reports, 20+ emails captured, 5+ calls booked.

## Meterline-only channel

This is the only paid-grade channel and the revenue source:

- **Account managers and sales engineers** send the calculator link to every
  Meterline account with LLM spend near or above committed-capacity level.
- **Every report with monthly savings over $1,000** shows the Meterline
  committed-capacity CTA and can be routed to the Meterline sales inbox (the
  lead gave an email). [TODO: VERIFY routing owner and inbox.]
- **Meterline newsletter and customer success emails** include the sample
  report as a value-first tool.
- **Co-marketing:** publish a quarterly "LLM list price check" post under the
  Meterline brand using `PRICING_SOURCES.md`.

## Good week-1 metrics

- **100+ completed reports** (results shown).
- **20+ emails captured** (20%+ capture from completed reports).
- **5+ calls booked** from the over-$1,000/month CTA.
- **1+ qualified Meterline opportunity** with $1,000+/month savings.
- **Errors:** under 2% API 5xx; any AI outage shows the manual banner clearly.

If week 1 hits 100 users and 5 calls, repeat the teardown posts and pass
qualified reports to sales. If it hits under 30 completed reports, read
`METRICS.md` for the pivot threshold.
