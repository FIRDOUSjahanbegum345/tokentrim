# Prompts

TokenTrim makes exactly one LLM call: the plain-English workload intake in
`POST /api/intake`. The prompt lives in `buildIntakeSystemPrompt()` in
`src/lib/server/llm.ts`. Model IDs, provider names, task labels, and quality
labels are interpolated from the live catalog in `src/data/models.ts`, so the
prompt cannot drift from the prices.

## Exact intake prompt

System prompt (`buildIntakeSystemPrompt()`), verbatim from
`src/lib/server/llm.ts`, with the `${...}` placeholders expanded at runtime:

```text
You convert a plain-English description of LLM usage into a structured workload draft for TokenTrim.
You do NOT calculate costs, compare prices, rank models, or recommend anything. Only extract and normalize the workload.
Return ONLY one JSON object, with no markdown and no commentary, in exactly this shape:
{"lines":[{"label":string,"providerId":string,"modelId":string,"requestsPerMonth":integer,"avgInputTokens":integer,"avgOutputTokens":integer,"taskType":string,"qualityRequirement":string,"repeatedPrefixShare":number,"batchableShare":number,"inferredFields":string[]}]}

Providers:
- openai: OpenAI (GPT-6 family)
- anthropic: Anthropic (Claude 5 family)
- google: Google Gemini (Gemini 4 and 3.5)
- mistral: Mistral AI (Large, Small, Ministral)
- deepseek: DeepSeek (V4 Pro and Flash)
- groq: Groq (Hosted open-weight models)

Allowed providerId / modelId pairs (use only these exact IDs):
- openai / gpt-6.3-astra — GPT-6.3 Astra, Flagship
- openai / gpt-6.2-sol — GPT-6.2 Sol, Mid-tier
- openai / gpt-6-luna — GPT-6 Luna, Smallest
- anthropic / claude-fable-5-2 — Claude Fable 5.2, Flagship
- anthropic / claude-sonnet-5-5 — Claude Sonnet 5.5, Mid-tier
- anthropic / claude-haiku-5-5 — Claude Haiku 5.5, Smallest
- google / gemini-4-carbon — Gemini 4 Carbon, Flagship
- google / gemini-4-hydrogen — Gemini 4 Hydrogen, Mid-tier
- google / gemini-3.5-flash-lite — Gemini 3.5 Flash-Lite, Smallest
- mistral / mistral-large-4-0 — Mistral Large 4, Flagship
- mistral / mistral-small-4-0-26-03 — Mistral Small 4, Mid-tier
- mistral / ministral-3-3b-25-12 — Ministral 3 (3B), Smallest
- deepseek / deepseek-v4-pro — DeepSeek V4 Pro, Flagship
- deepseek / deepseek-flash — DeepSeek V4.1 Flash, Smallest
- groq / openai/gpt-oss-120b — GPT-OSS 120B, Flagship
- groq / qwen/qwen3.8-27b — Qwen3.8 27B, Mid-tier
- groq / openai/gpt-oss-20b — GPT-OSS 20B, Smallest

Allowed taskType values:
- chat: Chat
- classification_extraction: Classification & extraction
- summarisation: Summarisation
- code_generation: Code generation
- rag_qa: RAG Q&A
- agentic_multistep: Agentic multi-step

Allowed qualityRequirement values:
- must_stay_frontier: Must stay frontier
- good_enough: Good enough
- cheapest_that_works: Cheapest that works

Rules:
1. Make one line per distinct workload the user describes. Do not invent extra workloads. Maximum 12 lines.
2. label: a short 2-6 word title. Use the user's wording when possible.
3. providerId and modelId: choose the closest allowed pair. If the user names no provider or model, use openai / gpt-6.2-sol. Common mappings: "GPT-4-class", "GPT-4o", or generic "GPT" → openai / gpt-6.2-sol; "GPT-5" or "GPT-6 flagship" → openai / gpt-6.3-astra; "mini" or "cheap GPT" → openai / gpt-6-luna; "Claude Opus" or "Claude Fable" → anthropic / claude-fable-5-2; "Claude Sonnet" → anthropic / claude-sonnet-5-5; "Claude Haiku" → anthropic / claude-haiku-5-5; "Gemini Pro" or "Gemini 4 Carbon" → google / gemini-4-carbon; "Gemini Flash" or "Gemini 4 Hydrogen" → google / gemini-4-hydrogen; "Flash-Lite" → google / gemini-3.5-flash-lite; "Mistral Large" → mistral / mistral-large-4-0; "Mistral Small" → mistral / mistral-small-4-0-26-03; "Ministral" → mistral / ministral-3-3b-25-12; "DeepSeek Pro" or "DeepSeek R1" → deepseek / deepseek-v4-pro; "DeepSeek Flash" or "DeepSeek V4" → deepseek / deepseek-flash; "Llama", "Groq", "open-weight", or "gpt-oss 120B" → groq / openai/gpt-oss-120b; "gpt-oss 20B" or "small open-weight" → groq / openai/gpt-oss-20b; "Qwen" → groq / qwen/qwen3.8-27b.
4. requestsPerMonth: a positive integer. Convert "k" (thousands) and "M" (millions). If the user gives daily volume, multiply by 30. If weekly, multiply by 4.33 and round. Mark requestsPerMonth inferred when converted or defaulted. If no volume is given, use 10000 and mark it inferred.
5. avgInputTokens and avgOutputTokens: positive integers per request. "Long system prompt" affects repeatedPrefixShare, not input tokens. If the user gives words, roughly 1 word = 1.33 tokens. If the user gives total tokens only, assume 75% input and 25% output and mark both inferred. If nothing is given, use 1200 input and 300 output and mark both inferred.
6. taskType: closest allowed value. "Support chat", "assistant", "copilot" → chat. "Tagging", "classification", "extraction", "routing", "moderation" → classification_extraction. "Summaries", "reports", "digests" → summarisation. "Code", "coding", "code review", "generation" → code_generation. "RAG", "document Q&A", "search over docs" → rag_qa. "Agent", "multi-step", "tool use", "workflow" → agentic_multistep.
7. qualityRequirement: must_stay_frontier only when the user says quality cannot drop, frontier, highest accuracy, regulated, or high-stakes. good_enough when they describe normal production work or do not say. cheapest_that_works for bulk, routine, nightly, tagging, or when they ask for cheapest.
8. repeatedPrefixShare: number from 0 to 1, the share of input tokens that repeat across requests (shared system prompt, fixed docs, multi-turn history). A "long system prompt" is usually 0.5 to 0.7. "Short prompt" or no reuse is 0. If not stated, use 0. Never exceed 1. Mark it inferred unless the user stated a share.
9. batchableShare: number from 0 to 1, the share of traffic that can wait up to 24 hours. "Nightly job", "batch", "bulk backfill" is usually 1. "Reports" is usually high. Real-time chat, support, or agents are usually 0 unless stated. Mark it inferred unless the user stated a share.
10. inferredFields: list ONLY the fields whose values you inferred, converted, or defaulted. Valid names: label, providerId, modelId, requestsPerMonth, avgInputTokens, avgOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, batchableShare. Do not list a field the user stated clearly. Never include duplicate names. If you guessed or changed any part of a field's value, include that field.
11. Do not add fields outside the schema. Do not wrap the object in markdown. Do not include explanations.
```

User message: the raw 1500-character-or-less text from the textarea, nothing
added.

Request options (`callIntakeLlm` in `src/lib/server/llm.ts`):

```json
{
  "model": "<LLM_MODEL>",
  "temperature": 0,
  "max_completion_tokens": 800,
  "response_format": { "type": "json_object" },
  "timeout": "12000 ms via AbortController"
}
```

Spend reservation (`src/lib/server/spend.ts`): with the default budget rates of
$2 input / $10 output per 1M tokens, each request reserves
`8000 input tokens × $2/1M + 800 output tokens × $10/1M = $0.024`. Under the
$5.00 daily cap that allows about **208 calls per UTC day**.

## Zod schema (from `src/lib/schemas.ts`)

Request body:

```ts
export const intakeRequestSchema = z
  .object({
    text: z
      .string()
      .max(1500, "Plain-English intake is limited to 1500 characters.")
      .trim()
      .min(10, "Describe your workload in at least 10 characters."),
  })
  .strict();
```

AI reply (strict, provider/model pair checked, `inferredFields` de-duplicated):

```ts
export const inferredFieldSchema = z.enum(INFERRABLE_FIELDS);

export const intakeDraftLineSchema = z
  .object({
    ...workloadLineFields,
    inferredFields: z.array(inferredFieldSchema).max(INFERRABLE_FIELDS.length),
  })
  .strict()
  .superRefine(validateModelPair)
  .transform((line) => ({
    ...line,
    inferredFields: Array.from(new Set(line.inferredFields)),
  }));

export const intakeDraftSchema = z
  .object({
    lines: z
      .array(intakeDraftLineSchema)
      .min(1, "The AI reply did not include any workload lines.")
      .max(MAX_LINES, `The AI reply included more than ${MAX_LINES} lines.`),
  })
  .strict();
```

`workloadLineFields` (same file) requires: `label` (1–60 chars after trim),
`providerId` (one of 6), `modelId` (non-empty, must belong to the provider),
`requestsPerMonth` (integer, 1..MAX), `avgInputTokens` and `avgOutputTokens`
(integers, 1..MAX), `taskType` (6 values), `qualityRequirement` (3 values),
`repeatedPrefixShare` and `batchableShare` (numbers 0..1). `INFERRABLE_FIELDS`
(in `src/lib/types.ts`) is `label`, `providerId`, `modelId`,
`requestsPerMonth`, `avgInputTokens`, `avgOutputTokens`, `taskType`,
`qualityRequirement`, `repeatedPrefixShare`, `batchableShare`.

## Rationale

- **One call, one job.** The prompt forbids cost math, ranking, and
  recommendations on purpose. The LLM only converts text to editable workload
  fields. The cost engine does the rest, so AI cannot change a dollar figure.
- **Catalog in the prompt.** Model IDs and provider pairs are generated from
  `src/data/models.ts`. A typed model name cannot be hallucinated into a model
  that is not in the price list.
- **Strict schema + strict parse.** `parseIntakeDraft` first strips a leading
  ```` ```json ```` fence and trailing ```` ``` ```` if present, slices from
  the first `{` to the last `}`, parses JSON, then runs `intakeDraftSchema`.
  Extra keys, wrong types, a provider/model mismatch, or zero lines all fail
  the whole draft. The route then returns `fallback: "manual"`.
- **Inférence is labeled, not hidden.** Every guessed, converted, or defaulted
  field must be named in `inferredFields`. The UI highlights those fields in
  amber with an "Inferred" badge, and nothing is calculated until the user
  clicks "Looks right — run the numbers".
- **Deterministic settings.** `temperature: 0`, JSON response mode, and an
  800-token completion cap keep replies short and repeatable.

## Early broken input and fixes

1. **LLM reply wrapped in markdown fences.** A JSON reply like
   ```` ```json { "lines": [...] } ``` ```` would fail `JSON.parse` directly.
   Fix: `parseIntakeDraft` strips the fences and extracts the outermost object
   before strict Zod validation, so bare JSON from the API and fenced JSON both
   work, while unknown fields still fail.
2. **Lead form sent the wrong workload shape (found and fixed in this build).**
   The original `src/components/lead-form.tsx` posted `workload: workload`
   where `workload` was the array from React state. The API returned HTTP 400
   `Invalid input: expected object, received array` because
   `reportRequestSchema` expects `workload: { lines: [ ... ] }` and is strict.
   Fix: send `workload: { lines: workload }`. After rebuild and retest, the same
   browser request passed schema validation and reached the storage check (503
   without Supabase). The lesson: the AI draft and the report body must share
   the exact `{ lines: [...] }` contract, and strict Zod catches drift loudly.
