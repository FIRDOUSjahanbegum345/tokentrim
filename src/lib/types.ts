import type {
  ProviderId,
  QualityRequirement,
  QualityTier,
  TaskType,
} from "@/data/models";

/** One workload line as submitted by the form or recomputed on the server. */
export interface WorkloadLine {
  label: string;
  providerId: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: number;
  batchableShare: number;
}

export interface Workload {
  lines: WorkloadLine[];
}

/** The six fields an LLM may infer. Kept in one place for prompt and validation. */
export const INFERRABLE_FIELDS = [
  "label",
  "providerId",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchableShare",
] as const;

export type InferrableField = (typeof INFERRABLE_FIELDS)[number];

export type LeadMode = "report" | "price_drop";

export interface LeverAmounts {
  /** Lever 1: list-price saving from moving to the cheapest qualifying model. */
  downgradeUsd: number;
  /** Lever 2: cache write + cache read saving on the post-downgrade model. */
  promptCachingUsd: number;
  /** Lever 3: batch discount on non-overlapping post-cache spend. */
  batchUsd: number;
  /** Lever 4: routing saving on easy, non-batchable requests. */
  routingUsd: number;
  /** Lever 5: flat 20% Meterline committed-capacity discount on the remainder. */
  meterlineUsd: number;
  totalUsd: number;
}

export interface ModelOption {
  modelId: string;
  providerId: ProviderId;
  providerName: string;
  name: string;
  tier: QualityTier;
  taskQuality: QualityTier;
  monthlyUsd: number;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeOff: string;
}

export interface RoutingAssumption {
  taskType: TaskType;
  /** Documented share of easy, non-batchable requests assumed routable (0..1). */
  assumedShareOfNonBatchable: number;
  /** Share actually applied (equals assumed share when routing is applied, else 0). */
  appliedShareOfNonBatchable: number;
  /** appliedShareOfNonBatchable x (1 - batchableShare): share of all traffic routed. */
  routedTrafficShare: number;
  targetModelId: string | null;
  targetModelName: string | null;
  applied: boolean;
  reason: string;
}

export interface LineResult {
  lineIndex: number;
  label: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixShare: number;
  batchableShare: number;
  currentProviderId: ProviderId;
  currentModelId: string;
  currentModelName: string;
  currentMonthlyUsd: number;
  selectedProviderId: ProviderId;
  selectedModelId: string;
  selectedModelName: string;
  selectedTier: QualityTier;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  levers: LeverAmounts;
  reason: string;
  cacheNote: string;
  batchNote: string;
  routing: RoutingAssumption;
  qualityGap: boolean;
  options: ModelOption[];
}

export interface CostAssumptions {
  routingSharesByTask: Record<TaskType, number>;
  meterlineDiscount: number;
  cacheModel: string;
  qualityTierMethod: string;
}

export interface CostFlags {
  /** True when monthly savings are strictly greater than $1,000. */
  showMeterlineCta: boolean;
  /** True when monthly savings are strictly less than $50. */
  isAlreadyEfficient: boolean;
  leadMode: LeadMode;
}

export interface CostResult {
  version: 1;
  currency: "USD";
  lines: LineResult[];
  currentMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  /** monthlySavingsUsd / currentMonthlyUsd (0..1). */
  savingsRate: number;
  levers: LeverAmounts;
  flags: CostFlags;
  leverOrder: string[];
  assumptions: CostAssumptions;
}

/** Public, PII-free report payload. Never contains email or companyName. */
export interface PublicReport {
  slug: string;
  createdAt: string;
  workload: Workload;
  result: CostResult;
}
