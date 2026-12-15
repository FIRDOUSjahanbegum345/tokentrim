# Pricing Sources

All prices in `src/data/models.ts` are USD per 1,000,000 tokens (per 1M input,
output, cache write, and cache read) plus the published batch discount.

**Price check date: 15 December 2026 (2026-12-15).**

Prices change. Re-check every source below before trusting an estimate for a
real purchasing decision. TokenTrim is a free estimator, not a quote.

## Source URLs checked on 2026-12-15

### OpenAI

- Pricing: https://developers.openai.com/api/docs/pricing
- Models: https://developers.openai.com/api/docs/models
- Prompt caching: https://developers.openai.com/api/docs/guides/prompt-caching
- Batch API: https://developers.openai.com/api/docs/guides/batch

Models recorded:

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `gpt-6.3-astra` | flagship | $8.00 | $40.00 | $10.00 (30 min) | $0.40 | 50% |
| `gpt-6.2-sol` | mid | $2.00 | $10.00 | $2.50 (30 min) | $0.10 | 50% |
| `gpt-6-luna` | smallest | $0.10 | $0.50 | $0.125 (30 min) | $0.01 | 50% |

Notes: explicit prompt caching uses a 30-minute cache, with writes at 1.25x the
input rate and reads at the listed cache-read rate. Batch API is 50% off.

### Anthropic

- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Models overview: https://platform.claude.com/docs/en/models/overview
- Prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Batch processing: https://platform.claude.com/docs/en/build-with-claude/batch-processing

Models recorded:

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `claude-fable-5-2` | flagship | $8.00 | $40.00 | $10.00 (5 min) | $0.20 | 50% |
| `claude-sonnet-5-5` | mid | $2.00 | $10.00 | $2.50 (5 min) | $0.10 | 50% |
| `claude-haiku-5-5` | smallest | $0.10 | $0.50 | $0.125 (5 min) | $0.01 | 50% |
| `claude-haiku-5-5` (>100K input tokens) | smallest | $0.50 | $2.50 | $0.625 (5 min) | $0.05 | 50% |

Notes: 5-minute cache writes cost 1.25x input. Claude Haiku 5.5 charges a
higher rate when a single prompt exceeds 100,000 input tokens; TokenTrim
switches to the long-context row above 100,000 `avgInputTokens`. Batch API is
50% off. Other cache durations (for example 1-hour caching) are not modeled.

### Google Gemini

- AI Studio API pricing: https://aistudio.google.com/docs/pricing
- Vertex / Model Garden pricing: https://cloud.google.com/model-garden/pricing
- Prompt caching: https://ai.google.dev/gemini-api/docs/caching
- Batch API: https://ai.google.dev/gemini-api/docs/batch-api

Models recorded:

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `gemini-4-carbon` | flagship | $4.00 | $20.00 | $4.00 (assumed base input) | $0.20 | 50% |
| `gemini-4-hydrogen` | mid | $1.50 | $7.50 | $1.50 (assumed base input) | $0.075 | 50% |
| `gemini-3.5-flash-lite` | smallest | $0.30 | $2.50 | $0.30 (assumed base input) | $0.03 | 50% |

Notes:

- Gemini Batch API is 50% off list price.
- For Gemini 4 Carbon and 4 Hydrogen, caching is modeled as implicit caching:
  cache reads are 95% off and no cache-write premium is charged before
  2027-01-12. Explicit cache writes are not supported today, so writes are
  assumed at the base input rate.
- For Gemini 3.5 Flash-Lite, reads are modeled at $0.03/1M and writes at the
  base input rate. Explicit cache **storage** ($1.00 per 1M tokens per hour)
  is excluded from the monthly token estimate.
- Re-check the caching prices after 2027-01-12, when Google's cache pricing
  changes take effect. Promotional pricing on other Gemini SKUs (such as the
  Gemini 3.8/3.6 promotions that end 1 January 2027) is not modeled because
  those SKUs are not in the catalog.

### Mistral AI

- Pricing (USD): https://docs.mistral.ai/inference/pricing?currency=usd
- Model catalog and model pages: https://docs.mistral.ai/models
- Prompt caching: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
- Batch inference: https://docs.mistral.ai/capabilities/batch

Model pages referenced under `docs.mistral.ai/models`:

- `mistral-large-4-0` (Mistral Large 4)
- `mistral-small-4-0-26-03` (Mistral Small 4)
- `ministral-3-3b-25-12` (Ministral 3, 3B)

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `mistral-large-4-0` | flagship | $0.70 | $2.10 | $0.70 (assumed base input) | $0.07 | 50% |
| `mistral-small-4-0-26-03` | mid | $0.15 | $0.60 | not published | not published | 50% |
| `ministral-3-3b-25-12` | smallest | $0.10 | $0.10 | not published | not published | 50% |

Notes: Mistral publishes no separate cache-write premium for Mistral Large 4,
so writes are priced at the base input rate. The USD pricing table lists no
cached-input price for Mistral Small 4 or Ministral 3 (3B), so TokenTrim sets
their cache saving to exactly $0 and explains why in the UI. Batch API is 50%
off list price.

### DeepSeek

- Pricing: https://api-docs.deepseek.com/quick_start/pricing
- Models and context: https://api-docs.deepseek.com/quick_start/pricing

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `deepseek-v4-pro` | flagship | $1.32 | $3.96 | $1.32 (cache-miss input rate) | $0.044 | none published |
| `deepseek-flash` | smallest | $0.30 | $1.20 | $0.30 (cache-miss input rate) | $0.006 | none published |

Notes and documented deviation:

- DeepSeek's current pricing page lists exactly two current text models:
  DeepSeek V4 Pro and DeepSeek V4.1 Flash (served by `deepseek-flash`). There
  is **no separate mid-tier DeepSeek model** in the catalog. Instead of
  inventing one, TokenTrim records both current models and documents the gap.
  DeepSeek therefore offers a flagship and a smallest model, not three tiers.
- Rates use the standard (peak) prices; off-peak rates are 50% lower but are
  not modeled as a separate lever.
- Cache writes are priced at the cache-miss input rate; cache hits use the
  listed cache-read rate.
- No batch discount is published, so batch saving is $0.

### Groq (hosted open-weight provider)

- Models and pricing: https://console.groq.com/docs/models
- Batch API: https://console.groq.com/docs/batch
- Prompt caching: https://console.groq.com/docs/prompt-caching
- GPT-OSS 120B model page: https://console.groq.com/docs/model/openai/gpt-oss-120b
- GPT-OSS 20B model page: https://console.groq.com/docs/model/openai/gpt-oss-20b
- Qwen 3.8 27B model page: https://console.groq.com/docs/model/qwen/qwen3.8-27b

| Model ID | Tier | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch discount |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `openai/gpt-oss-120b` | flagship | $0.33 | $0.71 | $0.33 (no write fee) | $0.17 | 50% |
| `qwen/qwen3.8-27b` | mid | $0.80 | $4.00 | not listed | not listed | not batch-eligible |
| `openai/gpt-oss-20b` | smallest | $0.17 | $0.36 | $0.17 (no write fee) | $0.09 | 50% |

Notes:

- Groq hosts open-weight models, so this provider satisfies the
  "hosted open-weight provider" requirement. Together AI's pricing page
  (https://www.together.ai/pricing, checked 2026-12-15) was also reviewed
  during provider selection; Groq was chosen for the catalog.
- Prompt caching on Groq is automatic: cache hits cost the listed cache-read
  price, there is no write fee (writes are at the base input rate), and hits
  expire after 2 hours without use.
- Groq's model page does not list Qwen3.8 27B for prompt caching, so its cache
  saving is $0. Qwen3.8 27B is also not on Groq's Batch API eligibility list,
  so its batch saving is $0.
- **No-stack caveat:** Groq states that prompt-caching and batch discounts do
  not stack. TokenTrim applies the required cache-then-batch order, so a Groq
  estimate that uses both levers may be more optimistic than Groq's billing.
  The caveat is shown in the model's batch note and in the UI assumptions.

## Catalog summary

- Providers: 6 (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq).
- Models: 17 rows (including the Claude Haiku 5.5 long-context row).
- All prices: USD per 1M tokens, checked 2026-12-15.
- Checked-in source of truth: `src/data/models.ts`.

## Quality tiers (TokenTrim heuristic, not a provider benchmark)

None of the providers above publishes a per-task quality tier in its pricing
docs. TokenTrim therefore uses a transparent, deterministic rule:

| Model tier | `chat`, `rag_qa`, `code_generation`, `agentic_multistep` | `classification_extraction`, `summarisation` |
| --- | --- | --- |
| flagship | flagship | flagship |
| mid | mid | flagship |
| smallest | smallest | mid |

Quality requirements map to a minimum task-quality tier:

- `must_stay_frontier` → `flagship`
- `good_enough` → `mid`
- `cheapest_that_works` → `smallest` (any tier)

Replace `taskQuality` in `src/data/models.ts` with your own evals if your
workload differs.

## Other assumptions

- **Prompt caching model:** the first request writes the repeated prefix once
  at the cache-write price; the remaining `N - 1` requests read it at the
  cache-read price. The non-repeated input and all output are charged at list.
  If the cached candidate costs at least as much as no caching, caching is left
  off and saves exactly $0.
- **Batch:** published batch discount multiplied by the batchable share of the
  post-cache bill.
- **Routing:** documented shares of easy **non-batchable** requests (35% for
  chat/RAG Q&A, 50% for classification/extraction and summarisation, 20% for
  code generation and agentic multi-step) go to the provider's smallest
  qualifying model. Routing applies only when the selected model is still
  flagship or mid-tier and a smallest-tier model from the same provider still
  meets the quality requirement. Under the tier rule above, a smallest model
  only qualifies for `good_enough`/`cheapest_that_works` on classification and
  summarisation, where it is usually already the cheapest qualifying model;
  routing is therefore often $0, and the UI explains that honestly.
- **Meterline committed capacity:** a flat, assumed 20% discount applied last
  to the remaining post-optimization spend. This is a Meterline assumption, not
  a public list price.
- **Excluded:** taxes, negotiated enterprise discounts other than Meterline's
  assumed 20%, off-peak DeepSeek rates, Gemini cache storage fees, and cache
  durations other than the ones noted above.

## Re-check schedule

| What | When | Why |
| --- | --- | --- |
| Gemini 4 Carbon / Hydrogen cache pricing | On or after 2027-01-12 | Google's cache-write pricing changes on that date |
| Promotional Gemini SKUs | 2027-01-01 | Promotions for Gemini 3.8/3.6 SKUs end; those SKUs are not modeled |
| DeepSeek peak/off-peak rates | Quarterly | Off-peak rates are 50% lower and not modeled |
| Groq Qwen cache/batch eligibility | Quarterly | The model is a preview and eligibility may change |
| All providers | Quarterly, or before any purchasing decision | List prices change without notice |
