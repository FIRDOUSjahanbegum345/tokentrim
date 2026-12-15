/**
 * Verified model catalog for TokenTrim.
 *
 * Every price is USD per 1M tokens, checked against the provider's official
 * pricing or model documentation on 2026-12-15. Full URLs and notes live in
 * PRICING_SOURCES.md. Keep this file as the single source of truth.
 *
 * Quality tiers are TokenTrim's documented, deterministic judgment, not a
 * provider benchmark:
 *   - flagship models are flagship quality on every task
 *   - mid-tier models are flagship on classification/extraction and
 *     summarisation, and mid-tier on the other four tasks
 *   - smallest models are mid-tier on classification/extraction and
 *     summarisation, and smallest on the other four tasks
 * Replace taskQuality with your own evals if your workload differs.
 */

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** Ordered from least to most capable. */
export const QUALITY_TIERS = ["smallest", "mid", "flagship"] as const;

export type QualityTier = (typeof QUALITY_TIERS)[number];

/** Routing shares for easy, non-batchable requests, by task type. */
export const ROUTING_SHARES: Record<TaskType, number> = {
  chat: 0.35,
  rag_qa: 0.35,
  classification_extraction: 0.5,
  summarisation: 0.5,
  code_generation: 0.2,
  agentic_multistep: 0.2,
};

/** Meterline's assumed flat committed-capacity discount. */
export const METERLINE_DISCOUNT = 0.2;

/** At or above this monthly saving we promote the Meterline capacity CTA. */
export const METERLINE_CTA_THRESHOLD_USD = 1000;

/** Below this monthly saving we show the honest "already efficient" state. */
export const ALREADY_EFFICIENT_THRESHOLD_USD = 50;

export const LEVER_ORDER = [
  "Model downgrade (list price, post-downgrade model)",
  "Prompt caching (post-downgrade model only)",
  "Batch pricing (post-cache spend x batchable share)",
  "Smart routing (non-batchable traffic to the provider's smallest qualifying model)",
  "Meterline committed capacity (flat 20% off the remainder)",
] as const;

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification & extraction",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG Q&A",
  agentic_multistep: "Agentic multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough",
  cheapest_that_works: "Cheapest that works",
};

export const TIER_LABELS: Record<QualityTier, string> = {
  flagship: "Flagship",
  mid: "Mid-tier",
  smallest: "Smallest",
};

export interface ModelPricing {
  inputPerM: number;
  outputPerM: number;
  /** Price for cached input tokens (cache hits). Null means no published cache price. */
  cacheReadPerM: number | null;
  /** Price for writing the repeated prefix once. Null means the cache read price is also unavailable. */
  cacheWritePerM: number | null;
  /** Fraction off list price for the provider's batch tier (0.5 = 50% off). */
  batchDiscount: number;
  cacheNote: string;
  batchNote: string;
}

export interface LongContextPricing {
  /** Use this pricing when avgInputTokens is strictly greater than this threshold. */
  thresholdInputTokens: number;
  pricing: ModelPricing;
  note: string;
}

export interface ModelInfo {
  id: string;
  providerId: ProviderId;
  name: string;
  tier: QualityTier;
  taskQuality: Record<TaskType, QualityTier>;
  pricing: ModelPricing;
  longContext?: LongContextPricing;
  contextWindow: string;
  summary: string;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  note: string;
}

export const PROVIDERS: readonly ProviderInfo[] = [
  { id: "openai", name: "OpenAI", note: "GPT-6 family" },
  { id: "anthropic", name: "Anthropic", note: "Claude 5 family" },
  { id: "google", name: "Google Gemini", note: "Gemini 4 and 3.5" },
  { id: "mistral", name: "Mistral AI", note: "Large, Small, Ministral" },
  { id: "deepseek", name: "DeepSeek", note: "V4 Pro and Flash" },
  { id: "groq", name: "Groq", note: "Hosted open-weight models" },
] as const;

function taskQualityFor(tier: QualityTier): Record<TaskType, QualityTier> {
  const record = {} as Record<TaskType, QualityTier>;
  for (const task of TASK_TYPES) {
    if (tier === "flagship") {
      record[task] = "flagship";
    } else if (tier === "mid") {
      record[task] =
        task === "classification_extraction" || task === "summarisation"
          ? "flagship"
          : "mid";
    } else {
      record[task] =
        task === "classification_extraction" || task === "summarisation"
          ? "mid"
          : "smallest";
    }
  }
  return record;
}

function model(
  input: Omit<ModelInfo, "taskQuality">,
): ModelInfo {
  return { ...input, taskQuality: taskQualityFor(input.tier) };
}

const BATCH_50 = "Batch API is 50% off list price.";

export const MODELS: readonly ModelInfo[] = [
  // -------------------------------------------------------------------------
  // OpenAI — https://developers.openai.com/api/docs/pricing (checked 2026-12-15)
  // -------------------------------------------------------------------------
  model({
    id: "gpt-6.3-astra",
    providerId: "openai",
    name: "GPT-6.3 Astra",
    tier: "flagship",
    contextWindow: "1.05M",
    summary: "OpenAI's flagship for complex reasoning and coding.",
    pricing: {
      inputPerM: 8,
      outputPerM: 40,
      cacheReadPerM: 0.4,
      cacheWritePerM: 10,
      batchDiscount: 0.5,
      cacheNote:
        "Explicit prompt caching: 30-minute cache writes cost $10.00/1M (1.25x input); cache reads cost $0.40/1M.",
      batchNote: BATCH_50,
    },
  }),
  model({
    id: "gpt-6.2-sol",
    providerId: "openai",
    name: "GPT-6.2 Sol",
    tier: "mid",
    contextWindow: "1.05M",
    summary: "OpenAI's everyday balance of intelligence and cost.",
    pricing: {
      inputPerM: 2,
      outputPerM: 10,
      cacheReadPerM: 0.1,
      cacheWritePerM: 2.5,
      batchDiscount: 0.5,
      cacheNote:
        "Explicit prompt caching: 30-minute cache writes cost $2.50/1M; cache reads cost $0.10/1M.",
      batchNote: BATCH_50,
    },
  }),
  model({
    id: "gpt-6-luna",
    providerId: "openai",
    name: "GPT-6 Luna",
    tier: "smallest",
    contextWindow: "1.05M",
    summary: "OpenAI's smallest model for high-volume, focused tasks.",
    pricing: {
      inputPerM: 0.1,
      outputPerM: 0.5,
      cacheReadPerM: 0.01,
      cacheWritePerM: 0.125,
      batchDiscount: 0.5,
      cacheNote:
        "Explicit prompt caching: 30-minute cache writes cost $0.125/1M; cache reads cost $0.01/1M.",
      batchNote: BATCH_50,
    },
  }),

  // -------------------------------------------------------------------------
  // Anthropic — https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-15)
  // -------------------------------------------------------------------------
  model({
    id: "claude-fable-5-2",
    providerId: "anthropic",
    name: "Claude Fable 5.2",
    tier: "flagship",
    contextWindow: "1M",
    summary: "Anthropic's top model for demanding reasoning and long-horizon work.",
    pricing: {
      inputPerM: 8,
      outputPerM: 40,
      cacheReadPerM: 0.2,
      cacheWritePerM: 10,
      batchDiscount: 0.5,
      cacheNote:
        "5-minute prompt-cache writes cost $10.00/1M (1.25x input); cache reads cost $0.20/1M.",
      batchNote: BATCH_50,
    },
  }),
  model({
    id: "claude-sonnet-5-5",
    providerId: "anthropic",
    name: "Claude Sonnet 5.5",
    tier: "mid",
    contextWindow: "1M",
    summary: "Anthropic's balanced model for speed and intelligence.",
    pricing: {
      inputPerM: 2,
      outputPerM: 10,
      cacheReadPerM: 0.1,
      cacheWritePerM: 2.5,
      batchDiscount: 0.5,
      cacheNote:
        "5-minute prompt-cache writes cost $2.50/1M (1.25x input); cache reads cost $0.10/1M.",
      batchNote: BATCH_50,
    },
  }),
  model({
    id: "claude-haiku-5-5",
    providerId: "anthropic",
    name: "Claude Haiku 5.5",
    tier: "smallest",
    contextWindow: "1M",
    summary: "Anthropic's fastest model for high-volume tasks.",
    pricing: {
      inputPerM: 0.1,
      outputPerM: 0.5,
      cacheReadPerM: 0.01,
      cacheWritePerM: 0.125,
      batchDiscount: 0.5,
      cacheNote:
        "Prompts up to 100K input tokens: 5-minute cache writes cost $0.125/1M; cache reads cost $0.01/1M.",
      batchNote: BATCH_50,
    },
    longContext: {
      thresholdInputTokens: 100_000,
      note: "Haiku 5.5 charges higher rates when a prompt is over 100,000 input tokens.",
      pricing: {
        inputPerM: 0.5,
        outputPerM: 2.5,
        cacheReadPerM: 0.05,
        cacheWritePerM: 0.625,
        batchDiscount: 0.5,
        cacheNote:
          "Prompts over 100K input tokens: 5-minute cache writes cost $0.625/1M; cache reads cost $0.05/1M.",
        batchNote: BATCH_50,
      },
    },
  }),

  // -------------------------------------------------------------------------
  // Google Gemini — https://aistudio.google.com/docs/pricing and
  // https://cloud.google.com/model-garden/pricing (checked 2026-12-15)
  // -------------------------------------------------------------------------
  model({
    id: "gemini-4-carbon",
    providerId: "google",
    name: "Gemini 4 Carbon",
    tier: "flagship",
    contextWindow: "1M+",
    summary: "Google's most capable reasoning model.",
    pricing: {
      inputPerM: 4,
      outputPerM: 20,
      cacheReadPerM: 0.2,
      cacheWritePerM: 4,
      batchDiscount: 0.5,
      cacheNote:
        "Implicit caching only: cache reads cost $0.20/1M (95% off); no cache-write premium before 2027-01-12. Explicit cache writes are not supported today.",
      batchNote: "Gemini Batch API is 50% off list price.",
    },
  }),
  model({
    id: "gemini-4-hydrogen",
    providerId: "google",
    name: "Gemini 4 Hydrogen",
    tier: "mid",
    contextWindow: "1M",
    summary: "Google's everyday model for coding and agentic workflows.",
    pricing: {
      inputPerM: 1.5,
      outputPerM: 7.5,
      cacheReadPerM: 0.075,
      cacheWritePerM: 1.5,
      batchDiscount: 0.5,
      cacheNote:
        "Implicit caching only: cache reads cost $0.075/1M (95% off); no cache-write premium before 2027-01-12. Explicit cache writes are not supported today.",
      batchNote: "Gemini Batch API is 50% off list price.",
    },
  }),
  model({
    id: "gemini-3.5-flash-lite",
    providerId: "google",
    name: "Gemini 3.5 Flash-Lite",
    tier: "smallest",
    contextWindow: "1M",
    summary: "Google's cost-efficient model for high-volume tasks.",
    pricing: {
      inputPerM: 0.3,
      outputPerM: 2.5,
      cacheReadPerM: 0.03,
      cacheWritePerM: 0.3,
      batchDiscount: 0.5,
      cacheNote:
        "Cache reads cost $0.03/1M. Cache writes are assumed at the base input rate; explicit cache storage ($1.00 per 1M tokens per hour) is excluded.",
      batchNote: "Gemini Batch API is 50% off list price.",
    },
  }),

  // -------------------------------------------------------------------------
  // Mistral AI — https://docs.mistral.ai/inference/pricing?currency=usd (checked 2026-12-15)
  // -------------------------------------------------------------------------
  model({
    id: "mistral-large-4-0",
    providerId: "mistral",
    name: "Mistral Large 4",
    tier: "flagship",
    contextWindow: "1M",
    summary: "Mistral's open-weight flagship for reasoning and agentic work.",
    pricing: {
      inputPerM: 0.7,
      outputPerM: 2.1,
      cacheReadPerM: 0.07,
      cacheWritePerM: 0.7,
      batchDiscount: 0.5,
      cacheNote:
        "Cached input costs $0.07/1M. Mistral publishes no separate cache-write premium, so writes are priced at the base input rate.",
      batchNote: "Batch API is 50% off list price.",
    },
  }),
  model({
    id: "mistral-small-4-0-26-03",
    providerId: "mistral",
    name: "Mistral Small 4",
    tier: "mid",
    contextWindow: "256K",
    summary: "Mistral's efficient generalist with hybrid reasoning.",
    pricing: {
      inputPerM: 0.15,
      outputPerM: 0.6,
      cacheReadPerM: null,
      cacheWritePerM: null,
      batchDiscount: 0.5,
      cacheNote:
        "Mistral's USD pricing table lists no cached-input price for Mistral Small 4, so caching savings are set to $0.",
      batchNote: "Batch API is 50% off list price.",
    },
  }),
  model({
    id: "ministral-3-3b-25-12",
    providerId: "mistral",
    name: "Ministral 3 (3B)",
    tier: "smallest",
    contextWindow: "256K",
    summary: "Mistral's 3B edge model for cheap, high-volume tasks.",
    pricing: {
      inputPerM: 0.1,
      outputPerM: 0.1,
      cacheReadPerM: null,
      cacheWritePerM: null,
      batchDiscount: 0.5,
      cacheNote:
        "Mistral's USD pricing table lists no cached-input price for Ministral 3 (3B), so caching savings are set to $0.",
      batchNote: "Batch API is 50% off list price.",
    },
  }),

  // -------------------------------------------------------------------------
  // DeepSeek — https://api-docs.deepseek.com/quick_start/pricing (checked 2026-12-15)
  // DeepSeek publishes exactly two current text models. deepseek-flash is the
  // smallest model in its family; there is no separate mid-tier model.
  // Peak (standard) rates are used. Off-peak rates are 50% lower.
  // -------------------------------------------------------------------------
  model({
    id: "deepseek-v4-pro",
    providerId: "deepseek",
    name: "DeepSeek V4 Pro",
    tier: "flagship",
    contextWindow: "1M",
    summary: "DeepSeek's flagship for demanding agentic and coding work.",
    pricing: {
      inputPerM: 1.32,
      outputPerM: 3.96,
      cacheReadPerM: 0.044,
      cacheWritePerM: 1.32,
      batchDiscount: 0,
      cacheNote:
        "Peak-rate cache hits cost $0.044/1M; cache writes are priced at the cache-miss input rate. Off-peak rates are 50% lower but are not modeled as a separate lever.",
      batchNote: "DeepSeek publishes no batch discount, so batch savings are $0.",
    },
  }),
  model({
    id: "deepseek-flash",
    providerId: "deepseek",
    name: "DeepSeek V4.1 Flash",
    tier: "smallest",
    contextWindow: "1M",
    summary: "DeepSeek's smallest current model, served by V4.1-Flash-1214.",
    pricing: {
      inputPerM: 0.3,
      outputPerM: 1.2,
      cacheReadPerM: 0.006,
      cacheWritePerM: 0.3,
      batchDiscount: 0,
      cacheNote:
        "Peak-rate cache hits cost $0.006/1M; cache writes are priced at the cache-miss input rate. Off-peak rates are 50% lower but are not modeled as a separate lever.",
      batchNote: "DeepSeek publishes no batch discount, so batch savings are $0.",
    },
  }),

  // -------------------------------------------------------------------------
  // Groq (hosted open-weight) — https://console.groq.com/docs/models (checked 2026-12-15)
  // -------------------------------------------------------------------------
  model({
    id: "openai/gpt-oss-120b",
    providerId: "groq",
    name: "GPT-OSS 120B",
    tier: "flagship",
    contextWindow: "131K",
    summary: "OpenAI's flagship open-weight model, hosted on Groq.",
    pricing: {
      inputPerM: 0.33,
      outputPerM: 0.71,
      cacheReadPerM: 0.17,
      cacheWritePerM: 0.33,
      batchDiscount: 0.5,
      cacheNote:
        "Automatic prompt caching: cache hits cost $0.17/1M with no write fee (writes at the base input rate). Hits expire after 2 hours without use.",
      batchNote:
        "Groq Batch API is 50% off. Groq states that cache and batch discounts do not stack; TokenTrim applies the required cache-then-batch order.",
    },
  }),
  model({
    id: "qwen/qwen3.8-27b",
    providerId: "groq",
    name: "Qwen3.8 27B",
    tier: "mid",
    contextWindow: "131K",
    summary: "Open-weight Qwen preview model on Groq.",
    pricing: {
      inputPerM: 0.8,
      outputPerM: 4,
      cacheReadPerM: null,
      cacheWritePerM: null,
      batchDiscount: 0,
      cacheNote:
        "Groq does not list Qwen3.8 27B as a prompt-caching model, so caching savings are $0.",
      batchNote:
        "Qwen3.8 27B is not on Groq's Batch API eligibility list, so batch savings are $0.",
    },
  }),
  model({
    id: "openai/gpt-oss-20b",
    providerId: "groq",
    name: "GPT-OSS 20B",
    tier: "smallest",
    contextWindow: "131K",
    summary: "OpenAI's small open-weight model, hosted on Groq.",
    pricing: {
      inputPerM: 0.17,
      outputPerM: 0.36,
      cacheReadPerM: 0.09,
      cacheWritePerM: 0.17,
      batchDiscount: 0.5,
      cacheNote:
        "Automatic prompt caching: cache hits cost $0.09/1M with no write fee (writes at the base input rate). Hits expire after 2 hours without use.",
      batchNote:
        "Groq Batch API is 50% off. Groq states that cache and batch discounts do not stack; TokenTrim applies the required cache-then-batch order.",
    },
  }),
];

export const MODEL_BY_ID: ReadonlyMap<string, ModelInfo> = new Map(
  MODELS.map((item) => [item.id, item]),
);

export const PROVIDER_BY_ID: ReadonlyMap<ProviderId, ProviderInfo> = new Map(
  PROVIDERS.map((provider) => [provider.id, provider]),
);

export const MODELS_BY_PROVIDER: Record<ProviderId, readonly ModelInfo[]> = {
  openai: [],
  anthropic: [],
  google: [],
  mistral: [],
  deepseek: [],
  groq: [],
};

const modelsByProviderMutable: Record<ProviderId, ModelInfo[]> = {
  openai: [],
  anthropic: [],
  google: [],
  mistral: [],
  deepseek: [],
  groq: [],
};

for (const item of MODELS) {
  modelsByProviderMutable[item.providerId].push(item);
}

for (const providerId of PROVIDER_IDS) {
  (MODELS_BY_PROVIDER as Record<ProviderId, readonly ModelInfo[]>)[providerId] =
    modelsByProviderMutable[providerId];
}

const QUALITY_RANK: Record<QualityTier, number> = {
  smallest: 0,
  mid: 1,
  flagship: 2,
};

const REQUIRED_TIER: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: "flagship",
  good_enough: "mid",
  cheapest_that_works: "smallest",
};

export function getModelById(id: string): ModelInfo | undefined {
  return MODEL_BY_ID.get(id);
}

export function isValidModelForProvider(
  providerId: ProviderId,
  modelId: string,
): boolean {
  const item = MODEL_BY_ID.get(modelId);
  return item !== undefined && item.providerId === providerId;
}

/**
 * A model qualifies when its documented task quality tier is at least the tier
 * required by the quality requirement.
 */
export function meetsQualityRequirement(
  item: ModelInfo,
  taskType: TaskType,
  requirement: QualityRequirement,
): boolean {
  return QUALITY_RANK[item.taskQuality[taskType]] >= QUALITY_RANK[REQUIRED_TIER[requirement]];
}
