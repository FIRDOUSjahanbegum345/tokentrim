# Landing Copy

## Hero

**Headline (7 words):**

> See what your LLM bill should be.

**Subheadline (15 words):**

> Describe your AI workload. Get a deterministic, lever-by-lever savings plan.
> No signup needed to try.

**Primary CTA button:** **Run my numbers — free**

**Secondary link:** Try the sample stack

## Social proof (MOCKED — replace before launch)

> **MOCKED — these are placeholders, not real customers, quotes, or figures.
> Replace every item with verified data or remove the section.**

- MOCKED: "We found $4,200 a month in savings in under five minutes."
  — Head of Platform, fake SaaS Co.
- MOCKED: "The lever chart made it easy to explain the plan to finance."
  — Staff Engineer, fake Fintech Inc.
- MOCKED: 1,000+ MOCKED workloads modeled.
- MOCKED: Used by 50 MOCKED engineering teams.

Do not publish the hero or social proof items above as real social proof.

## FAQ

### Is my data stored?

The calculator works in your browser without an account. Your workload is
saved in your own browser's `localStorage` so it is there when you come back;
Meterline cannot see it. When you ask for a report by email, the server stores
your workload, the computed result, and the email and company you entered in
Supabase. Email and company are private: they never appear on the public
`/r/[id]` page, in its HTML, or in its Open Graph image. The public report
shows only the workload lines and the result, and the page is marked `noindex`.
Plain-English intake sends your text (up to 1500 characters) to an
OpenAI-compatible model provider and keeps a daily spend counter in Supabase;
raw IPs are hashed, not stored.

### How accurate is this?

The cost engine uses list prices checked on 15 December 2026, and every
source URL and assumption is in `PRICING_SOURCES.md`. The math is deterministic
and the five levers are applied in one fixed order with no double counting.
It is an estimate, not a quote. Three inputs are assumptions: quality tiers
are TokenTrim's documented heuristic, not provider benchmarks; routing shares
and the cache-write model are modeled; and Meterline's 20% committed-capacity
discount is an assumed discount, not a public list price. Taxes, negotiated
enterprise discounts, and some promotional or off-peak rates are excluded.
Recheck prices before a purchasing decision.

### What are the five levers, in order?

1. Model downgrade (cheapest model that still meets your quality requirement,
   never a pricier model).
2. Prompt caching (on the post-downgrade model only).
3. Batch pricing (on the batchable share of the post-cache bill).
4. Smart routing (non-batchable traffic to a same-provider smallest model that
   still qualifies).
5. Meterline committed capacity (a flat assumed 20% off what is left).

Each lever is calculated on the remainder left by the earlier levers, so
nothing is counted twice. Baseline minus the sum of the five levers equals the
optimized bill. If a lever cannot save money, it shows $0 with the reason.

### Why does smart routing often show $0?

Under the quality-tier rule, a smallest-tier model is assumed to meet the
quality bar only on classification/extraction and summarisation. On those
tasks it is usually already the cheapest model that qualifies, so the
downgrade lever picked it first. If the selected model is already smallest-
tier, there is nothing cheaper for routing to move traffic to, so routing is
$0. Routing only applies when the selected model is still flagship or
mid-tier and a same-provider smallest model also qualifies. The result view
always explains the $0 or shows the assumed routing split.

### Do I need an account or an AI key?

No. The full calculator, sample stack, per-line breakdown, Top 3 options, and
lever chart work with no login, no account, and no AI. Plain-English intake is
optional and is the only feature that calls an LLM. If it is unavailable,
rate-limited, or over the daily budget, you get a clear message and a link to
the manual form, which works the same way.

### When do I hear from Meterline?

Only if you ask. If your monthly savings are over $1,000, the results show a
Meterline committed-capacity option; if they are under $50, the results say
your stack is already efficient and offer a price-drop email signup. You
choose whether to enter an email. The email form appears only after results
are shown.
