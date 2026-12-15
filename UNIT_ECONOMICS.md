# Unit Economics

Every number in this file is an **assumption** to test, not a measured fact.
Real prices, close rates, and take rates must replace the `[TODO: VERIFY]`
items before this model is used for a plan.

## Revenue model

TokenTrim is free. Meterline earns money when a report with large savings
becomes a committed-capacity customer. Assume:

- Average paying customer LLM spend: **$10,000/month** (`[TODO: VERIFY]`).
- Meterline margin on committed capacity: **10% of spend** = **$1,000/month**
  gross profit (`[TODO: VERIFY]`).
- Average contract life: **24 months**.
- Gross margin on the deal (sales effort, support): **60%**.

**LTV per paying customer** = $1,000 × 24 × 60% = **$14,400**.

## CAC per channel (early, $0 paid budget)

Organic channels cost time, not cash. Assume roughly 10 hours/week of founder
or SE time at an internal cost of $75/hour = $3,000/month shared across all
channels.

| Channel | Cost | Expected paying customers / month | CAC |
| --- | --- | --- | --- |
| Meterline account managers (warm accounts) | existing team time | 2 | ~$500–$1,000 (allocated time) `[TODO: VERIFY]` |
| Community posts (HN, Reddit, Discord, X) | 10 h/week | 1 | ~$1,500–$3,000 |
| Direct outbound (20 targets/day) | 5 h/week | 1 | ~$1,000–$2,000 |
| Referral from public `/r/[id]` reports | product | 0.5 | near $0 |

Target blended CAC: **under $3,000**. With LTV of $14,400, that is a
**4.8:1 LTV:CAC ratio** and a payback of about 3 months. That is healthy only
if the assumed 10% take rate is real; if Meterline's margin is 5%, LTV halves
to $7,200 and the same CAC is roughly 2.4:1, which is marginal.

## Report → call booked → paying customer math

Assume a monthly funnel at launch:

| Stage | Rate | Count / month |
| --- | --- | ---: |
| Completed reports (results shown) | — | 1,500 |
| Lead email captured | 15% | 225 |
| Calls booked (more than $1,000/month savings lead) | 10% of emails | 22 |
| Paying Meterline customers | 20% of calls | 4.5 |

So about **1,500 completed reports** are needed per month to add ~4.5 paying
customers. That is 50 reports/day, well inside the 10,000 reports/day scaling
plan in `ARCHITECTURE.md`.

## What must be true to reach $1M ARR in 18 months

$1M ARR is **$83,333 in monthly recurring revenue**, or **$83,333 / $1,000 =
about 84 paying customers** at the assumed $1,000/month gross profit per
customer.

To get 84 customers in 18 months while replacing any churn (assume 2% monthly
churn = ~1.7 lost customers/month at scale), Meterline needs about **5–6 new
customers per month** on average.

At 20% close from calls and 10% of emails booking calls, 5 customers/month
needs:

- 25 calls booked/month,
- 250 lead emails/month,
- **~1,670 completed reports/month** (about 56/day) at 15% email capture.

What must be true:

1. **Take rate ≥ 10%** on committed capacity, or average spend much higher
   than $10,000/month. `[TODO: VERIFY Meterline's real margin.]`
2. **15%+ email capture** on completed reports.
3. **10%+ of captured emails book a call**, and **20%+ of calls close** to
   Meterline committed capacity.
4. **CAC stays under $3,000**, mostly from the Meterline warm channel and
   public report referrals.
5. **Churn stays near 2%/month** or less.
6. **Traffic reaches ~1,700 completed reports/month** from organic and
   Meterline channels with no paid spend, or paid spend is added with a
   CAC below $3,000.

If the take rate is 5%, the target doubles to about 168 customers and
~3,300 completed reports/month. Check the real Meterline margin first; it is
the single biggest lever in this model.
