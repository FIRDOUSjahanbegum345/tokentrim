# Model Quality Tiers

Quality tiers in TokenTrim are a **documented heuristic**, not a provider
benchmark. No provider in the catalog publishes a per-task quality tier in its
pricing docs. The rule below is implemented once in `taskQualityFor()` in
`src/data/models.ts` and applies to every catalog row.

## The rule

| Nominal tier | `chat`, `rag_qa`, `code_generation`, `agentic_multistep` | `classification_extraction`, `summarisation` |
| --- | --- | --- |
| flagship | flagship | flagship |
| mid | mid | flagship |
| smallest | smallest | mid |

Quality requirements map to a minimum task tier:

- `must_stay_frontier` → requires `flagship`
- `good_enough` → requires `mid`
- `cheapest_that_works` → requires `smallest` (any tier)

Why: classification, extraction, and summarisation are assumed to be more
forgiving. A mid-tier model is treated as flagship quality there, and a
smallest model as mid quality there. On chat, RAG Q&A, code generation, and
agentic multi-step work, the nominal tier is used as-is.

Replace `taskQuality` with your own evals if your workload differs.

## Tiers for all 17 models in `src/data/models.ts`

`F` = flagship, `M` = mid, `S` = smallest. The last two columns are the
quality tier the model is assumed to deliver on those tasks.

| # | Model ID | Provider | Name | Nominal tier | chat / rag_qa / code_generation / agentic_multistep | classification_extraction / summarisation |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `gpt-6.3-astra` | OpenAI | GPT-6.3 Astra | flagship | F | F |
| 2 | `gpt-6.2-sol` | OpenAI | GPT-6.2 Sol | mid | M | F |
| 3 | `gpt-6-luna` | OpenAI | GPT-6 Luna | smallest | S | M |
| 4 | `claude-fable-5-2` | Anthropic | Claude Fable 5.2 | flagship | F | F |
| 5 | `claude-sonnet-5-5` | Anthropic | Claude Sonnet 5.5 | mid | M | F |
| 6 | `claude-haiku-5-5` | Anthropic | Claude Haiku 5.5 | smallest | S | M |
| 7 | `gemini-4-carbon` | Google Gemini | Gemini 4 Carbon | flagship | F | F |
| 8 | `gemini-4-hydrogen` | Google Gemini | Gemini 4 Hydrogen | mid | M | F |
| 9 | `gemini-3.5-flash-lite` | Google Gemini | Gemini 3.5 Flash-Lite | smallest | S | M |
| 10 | `mistral-large-4-0` | Mistral AI | Mistral Large 4 | flagship | F | F |
| 11 | `mistral-small-4-0-26-03` | Mistral AI | Mistral Small 4 | mid | M | F |
| 12 | `ministral-3-3b-25-12` | Mistral AI | Ministral 3 (3B) | smallest | S | M |
| 13 | `deepseek-v4-pro` | DeepSeek | DeepSeek V4 Pro | flagship | F | F |
| 14 | `deepseek-flash` | DeepSeek | DeepSeek V4.1 Flash | smallest | S | M |
| 15 | `openai/gpt-oss-120b` | Groq | GPT-OSS 120B | flagship | F | F |
| 16 | `qwen/qwen3.8-27b` | Groq | Qwen3.8 27B | mid | M | F |
| 17 | `openai/gpt-oss-20b` | Groq | GPT-OSS 20B | smallest | S | M |

`claude-haiku-5-5` also has a `longContext` pricing row that applies when
`avgInputTokens > 100,000`. It is the same model and the same tiers; only the
prices change. DeepSeek has no mid-tier model: DeepSeek's pricing page lists
only two current text models, so rows 13 and 14 are flagship and smallest.

## Public docs and benchmark sources

Pricing and model documentation (pricing checked 2026-12-15, full URLs in
`PRICING_SOURCES.md`; public model-card / overview URLs checked 2026-12-16):

| Provider | Public pricing / docs URL | Official model card / overview URL |
| --- | --- | --- |
| OpenAI | https://developers.openai.com/api/docs/pricing | https://developers.openai.com/api/docs/models (per-model pages, e.g. https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing | https://www.anthropic.com/system-cards (system cards per Claude model; models overview: https://platform.claude.com/docs/en/models/overview) |
| Google Gemini | https://ai.google.dev/gemini-api/docs/pricing (AI Studio: https://aistudio.google.com/docs/pricing) | https://deepmind.google/models/model-cards/ (per-model cards: https://deepmind.google/models/model-cards/gemini-4-carbon/, https://deepmind.google/models/model-cards/gemini-4-hydrogen/, https://deepmind.google/models/model-cards/gemini-3-5-flash-lite/) |
| Mistral AI | https://docs.mistral.ai/inference/pricing?currency=usd | https://docs.mistral.ai/models/overview (per-model pages, e.g. https://docs.mistral.ai/models/mistral-large-4-0, https://docs.mistral.ai/models/mistral-small-4-0-26-03) |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | Hugging Face model cards: https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro and https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash (API model list: https://api-docs.deepseek.com/quick_start/pricing) |
| Groq | https://console.groq.com/docs/models | Hosted model pages: https://console.groq.com/docs/model/openai/gpt-oss-120b, https://console.groq.com/docs/model/openai/gpt-oss-20b, https://console.groq.com/docs/model/qwen/qwen3.8-27b |

No provider-specific public benchmark page could be confirmed on 2026-12-16
for Mistral AI, DeepSeek, or Groq's hosted models beyond the model pages
above; those pages summarize capabilities, not comparable per-task benchmark
tables. Anthropic's system cards and Gemini's model cards include safety and
capability evaluations. Do not treat the heuristic table above as a benchmark
result. If you add a public benchmark column, record the exact URL, the
benchmark name, the date, and the task match (for example, code generation vs
reasoning).

## Judgment notes

- **Mid-tier promotion on two tasks.** The rule deliberately treats
  `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-4-hydrogen`,
  `mistral-small-4-0-26-03`, and `qwen/qwen3.8-27b` as flagship quality on
  classification/extraction and summarisation. If your evals show otherwise,
  change `taskQuality` in `src/data/models.ts`; the engine reads it directly.
- **Smallest tier on two tasks.** The same rule treats `gpt-6-luna`,
  `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `ministral-3-3b-25-12`,
  `deepseek-flash`, and `openai/gpt-oss-20b` as mid quality on those two tasks.
  This is why `cheapest_that_works` on chat selects `ministral-3-3b-25-12`:
  smallest-tier quality is enough for a "cheapest" chat requirement.
- **Routing consequence.** A smallest-tier model only qualifies for
  `good_enough` / `cheapest_that_works` on classification and summarisation.
  On those tasks it is usually already the cheapest qualifying model, so the
  downgrade lever selects it and routing stays at $0. Routing applies only when
  the selected model is still flagship or mid-tier and a same-provider smallest
  model also qualifies. The UI explains the $0.
- **Never upgrade.** If the current model already costs less than the cheapest
  qualifying upgrade, the engine keeps the current model and sets
  `qualityGap: true` instead of recommending a pricier model (tested with
  `gpt-6-luna` on `good_enough` chat).
- **Provider scope.** The downgrade lever can move to any provider's model,
  but smart routing stays inside the selected model's provider.
- **DeepSeek gap.** A `good_enough` requirement on DeepSeek chat has no
  DeepSeek mid-tier model to move to. The engine may move to another provider
  in the downgrade step; routing stays same-provider and will not use
  `deepseek-flash` because it is smallest-tier on chat.
- **Long-context Haiku.** Above 100,000 average input tokens, the higher
  `claude-haiku-5-5` prices apply. Tiers are unchanged.
- **Review cadence.** Re-check prices quarterly, and re-check tiers when a new
  model enters the catalog or when real evals exist. Keep `PRICING_SOURCES.md`
  in sync with every change.
