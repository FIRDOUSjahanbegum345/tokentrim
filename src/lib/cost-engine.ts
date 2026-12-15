import {
  ALREADY_EFFICIENT_THRESHOLD_USD,
  LEVER_ORDER,
  METERLINE_CTA_THRESHOLD_USD,
  METERLINE_DISCOUNT,
  MODELS,
  PROVIDER_BY_ID,
  QUALITY_LABELS,
  ROUTING_SHARES,
  TASK_LABELS,
  TIER_LABELS,
  getModelById,
  meetsQualityRequirement,
} from "@/data/models";
import type { ModelInfo, ModelPricing, ProviderId, TaskType } from "@/data/models";
import type {
  CostResult,
  LeverAmounts,
  LineResult,
  ModelOption,
  RoutingAssumption,
  Workload,
  WorkloadLine,
} from "@/lib/types";

/**
 * TokenTrim deterministic cost engine.
 *
 * Pure and side-effect free. No LLM is used for cost math, ranking, or
 * recommendations.
 *
 * Lever order (each lever applies only to what is left after the previous one):
 *   0. Baseline at the current model's list price.
 *   1. Model downgrade: cheapest qualifying model that is not more expensive.
 *   2. Prompt caching: cache write + cache read on the post-downgrade model.
 *   3. Batch: batch discount on post-cache spend x batchableShare.
 *   4. Routing: documented share of non-batchable traffic to the provider's
 *      smallest qualifying model.
 *   5. Meterline committed capacity: flat 20% off the remainder.
 *
 * Cache model:
 *   The repeated prefix is written once by the first request, then read from
 *   cache by the remaining requests:
 *     first request prefix cost  = I * p * cacheWriteRate
 *     later requests prefix cost = (N - 1) * I * p * cacheReadRate
 *     uncached input cost        = N * I * (1 - p) * inputRate
 *   If the cache candidate costs more than no caching, caching is left off
 *   and the saving is exactly $0 (never negative).
 *
 * Routing model:
 *   r = ROUTING_SHARES[taskType], share of easy non-batchable requests.
 *   q = r * (1 - batchableShare), share of all traffic that is routed.
 *   routing saving = q * (post-cache cost on selected model - post-cache cost
 *                      on the provider's smallest qualifying model).
 *   Routing is skipped when the selected model is already smallest, no
 *   smallest-tier model qualifies for the requested quality bar, or routing
 *   would not save money.
 */

const TOKENS_PER_MILLION = 1_000_000;
const EPSILON = 1e-9;
const SAVINGS_TOLERANCE_USD = 1e-6;

function roundPct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function rate(n: number): string {
  return `$${n.toFixed(2)}/1M`;
}

/**
 * Haiku 5.5 is the only catalog model with a prompt-length price step.
 * Everywhere else this returns the standard pricing object.
 */
export function getEffectivePricing(
  item: ModelInfo,
  avgInputTokens: number,
): ModelPricing {
  if (
    item.longContext !== undefined &&
    avgInputTokens > item.longContext.thresholdInputTokens
  ) {
    return item.longContext.pricing;
  }
  return item.pricing;
}

/** Exact monthly list-price cost for input and output tokens on one model. */
export function listCostForModel(
  item: ModelInfo,
  line: Pick<
    WorkloadLine,
    "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens"
  >,
): number {
  const pricing = getEffectivePricing(item, line.avgInputTokens);
  return (
    (line.requestsPerMonth * line.avgInputTokens * pricing.inputPerM +
      line.requestsPerMonth * line.avgOutputTokens * pricing.outputPerM) /
    TOKENS_PER_MILLION
  );
}

/**
 * Cost after prompt caching on one model, using the write-once, read-many
 * model described at the top of this file. Returns null when the model has no
 * published cache-read price or no repeated prefix is present.
 */
export function postCacheCostForModel(
  item: ModelInfo,
  line: WorkloadLine,
): number | null {
  const raw = listCostForModel(item, line);
  const pricing = getEffectivePricing(item, line.avgInputTokens);
  const p = line.repeatedPrefixShare;
  const n = line.requestsPerMonth;
  const i = line.avgInputTokens;
  const o = line.avgOutputTokens;

  if (
    p <= 0 ||
    pricing.cacheReadPerM === null ||
    pricing.cacheWritePerM === null
  ) {
    return null;
  }

  const uncachedInputCost = n * i * (1 - p) * pricing.inputPerM;
  const firstRequestWriteCost = i * p * pricing.cacheWritePerM;
  const laterRequestsReadCost = Math.max(n - 1, 0) * i * p * pricing.cacheReadPerM;
  const outputCost = n * o * pricing.outputPerM;

  const cachedCost =
    (uncachedInputCost + firstRequestWriteCost + laterRequestsReadCost + outputCost) /
    TOKENS_PER_MILLION;

  // Caching must never make the bill larger.
  return Math.min(raw, cachedCost);
}

function zeroLevers(): LeverAmounts {
  return {
    downgradeUsd: 0,
    promptCachingUsd: 0,
    batchUsd: 0,
    routingUsd: 0,
    meterlineUsd: 0,
    totalUsd: 0,
  };
}

function assertInvariant(
  currentMonthlyUsd: number,
  levers: LeverAmounts,
  optimizedMonthlyUsd: number,
  context: string,
): void {
  const difference = Math.abs(
    currentMonthlyUsd - levers.totalUsd - optimizedMonthlyUsd,
  );
  if (!(optimizedMonthlyUsd >= 0) || !(difference < SAVINGS_TOLERANCE_USD)) {
    throw new Error(
      `Cost engine invariant failed (${context}): current=${currentMonthlyUsd}, savings=${levers.totalUsd}, optimized=${optimizedMonthlyUsd}, diff=${difference}`,
    );
  }
}

function chooseDowngrade(
  line: WorkloadLine,
  current: ModelInfo,
  currentListCost: number,
): { selected: ModelInfo; downgradeSaving: number } {
  const qualifying = MODELS.filter((candidate) =>
    meetsQualityRequirement(candidate, line.taskType, line.qualityRequirement),
  )
    .map((candidate) => ({
      candidate,
      cost: listCostForModel(candidate, line),
    }))
    .filter(({ cost }) => cost <= currentListCost + EPSILON)
    .sort((a, b) => {
      if (Math.abs(a.cost - b.cost) > EPSILON) return a.cost - b.cost;
      if (a.candidate.providerId !== b.candidate.providerId) {
        return a.candidate.providerId.localeCompare(b.candidate.providerId);
      }
      return a.candidate.id.localeCompare(b.candidate.id);
    });

  const cheapest = qualifying[0];
  if (cheapest === undefined) {
    return { selected: current, downgradeSaving: 0 };
  }

  const saving = currentListCost - cheapest.cost;
  if (saving > EPSILON) {
    return { selected: cheapest.candidate, downgradeSaving: saving };
  }

  // Equal cost: keep the current model. Never upgrade to a pricier model.
  return { selected: current, downgradeSaving: 0 };
}

function buildOptions(
  line: WorkloadLine,
  current: ModelInfo,
  recommended: ModelInfo,
): ModelOption[] {
  const ranked = MODELS.filter((candidate) =>
    meetsQualityRequirement(candidate, line.taskType, line.qualityRequirement),
  )
    .map((candidate) => ({
      candidate,
      monthlyUsd: listCostForModel(candidate, line),
    }))
    .sort((a, b) => {
      if (Math.abs(a.monthlyUsd - b.monthlyUsd) > EPSILON) {
        return a.monthlyUsd - b.monthlyUsd;
      }
      if (a.candidate.providerId !== b.candidate.providerId) {
        return a.candidate.providerId.localeCompare(b.candidate.providerId);
      }
      return a.candidate.id.localeCompare(b.candidate.id);
    })
    .slice(0, 3);

  return ranked.map(({ candidate, monthlyUsd }) => {
    const isRecommended = candidate.id === recommended.id;
    const isCurrent = candidate.id === current.id;

    let tradeOff: string;
    if (isRecommended && isCurrent) {
      tradeOff =
        "Best fit: already the cheapest qualifying model, so no migration is needed.";
    } else if (isRecommended) {
      tradeOff = `Best fit: cheapest qualifying model; replaces ${current.name}.`;
    } else if (isCurrent) {
      tradeOff =
        "Your current model: it meets the bar, but costs more than the best fit.";
    } else if (candidate.tier === "flagship") {
      tradeOff = "Higher capability tier; costs more than the best fit.";
    } else if (candidate.tier === "mid") {
      tradeOff = "Middle tier; costs more than the best fit.";
    } else {
      tradeOff = "Lowest capability tier; costs more than the best fit.";
    }

    return {
      modelId: candidate.id,
      providerId: candidate.providerId,
      providerName: PROVIDER_BY_ID.get(candidate.providerId)?.name ?? candidate.providerId,
      name: candidate.name,
      tier: candidate.tier,
      taskQuality: candidate.taskQuality[line.taskType],
      monthlyUsd,
      isCurrent,
      isRecommended,
      tradeOff,
    };
  });
}

function buildReason(params: {
  current: ModelInfo;
  selected: ModelInfo;
  currentQualifies: boolean;
  line: WorkloadLine;
  levers: LeverAmounts;
  routingTarget: ModelInfo | null;
}): string {
  const { current, selected, currentQualifies, line, levers, routingTarget } =
    params;
  const taskLabel = TASK_LABELS[line.taskType];
  const qualityLabel = QUALITY_LABELS[line.qualityRequirement];

  let lead: string;
  if (selected.id !== current.id) {
    lead = `Switch from ${current.name} to ${selected.name}, the cheapest qualifying model for ${taskLabel}`;
  } else if (currentQualifies) {
    lead = `Keep ${current.name}, already the cheapest qualifying model for ${taskLabel}`;
  } else {
    lead = `Keep ${current.name} because no cheaper model meets your ${qualityLabel} bar and TokenTrim never recommends a pricier model`;
  }

  const steps: string[] = [];
  if (levers.promptCachingUsd > EPSILON) {
    steps.push(
      `cache ${roundPct(line.repeatedPrefixShare)} of its repeated prefix`,
    );
  }
  if (levers.batchUsd > EPSILON) {
    steps.push(
      `batch ${roundPct(line.batchableShare)} of traffic at ${roundPct(
        getEffectivePricing(selected, line.avgInputTokens).batchDiscount,
      )} off`,
    );
  }
  if (levers.routingUsd > EPSILON && routingTarget !== null) {
    steps.push(
      `route ${roundPct(
        ROUTING_SHARES[line.taskType],
      )} of non-batchable requests to ${routingTarget.name}`,
    );
  }

  const middle = steps.length > 0 ? `${steps.join("; ")}; ` : "";
  return `${lead}; ${middle}then apply Meterline's assumed 20% committed-capacity discount.`;
}

function analyzeLine(line: WorkloadLine, lineIndex: number): LineResult {
  const current = getModelById(line.modelId);
  if (current === undefined || current.providerId !== line.providerId) {
    throw new Error(
      `Unknown model "${line.modelId}" for provider "${line.providerId}" on line ${lineIndex + 1}.`,
    );
  }

  const levers = zeroLevers();
  const currentQualifies = meetsQualityRequirement(
    current,
    line.taskType,
    line.qualityRequirement,
  );

  // -------------------------------------------------------------------------
  // Baseline: exact input + output list cost on the current model.
  // -------------------------------------------------------------------------
  const currentMonthlyUsd = listCostForModel(current, line);

  // -------------------------------------------------------------------------
  // Lever 1: model downgrade.
  // -------------------------------------------------------------------------
  const { selected, downgradeSaving } = chooseDowngrade(
    line,
    current,
    currentMonthlyUsd,
  );
  levers.downgradeUsd = downgradeSaving;
  const postDowngrade = currentMonthlyUsd - downgradeSaving;

  // -------------------------------------------------------------------------
  // Lever 2: prompt caching, strictly on the post-downgrade selected model.
  // -------------------------------------------------------------------------
  const selectedPricing = getEffectivePricing(selected, line.avgInputTokens);
  const cachedCandidate = postCacheCostForModel(selected, line);
  let postCache = postDowngrade;
  let cacheNote: string;

  if (line.repeatedPrefixShare <= 0) {
    cacheNote = "No repeated prefix share was entered, so caching saves $0.";
  } else if (cachedCandidate === null) {
    cacheNote = selectedPricing.cacheNote;
  } else if (cachedCandidate < postDowngrade - EPSILON) {
    levers.promptCachingUsd = postDowngrade - cachedCandidate;
    postCache = cachedCandidate;
    const cacheWriteRate = selectedPricing.cacheWritePerM ?? selectedPricing.inputPerM;
    cacheNote = `Cached ${roundPct(line.repeatedPrefixShare)} of input tokens on ${
      selected.name
    }: the first request writes the prefix at ${rate(
      cacheWriteRate,
    )}, and later requests read it at ${rate(
      selectedPricing.cacheReadPerM ?? selectedPricing.inputPerM,
    )}.`;
  } else {
    cacheNote =
      "The cache write cost is not recovered at this request volume, so caching was left off and saves $0.";
  }

  // -------------------------------------------------------------------------
  // Lever 3: batch pricing on remaining post-cache spend x batchableShare.
  // -------------------------------------------------------------------------
  const batchableShare = line.batchableShare;
  const batchDiscount = selectedPricing.batchDiscount;
  let postBatch = postCache;
  let batchNote: string;

  if (batchableShare <= 0) {
    batchNote = "No traffic was marked batchable, so batch pricing saves $0.";
  } else if (batchDiscount <= 0) {
    batchNote = selectedPricing.batchNote;
  } else {
    levers.batchUsd = postCache * batchableShare * batchDiscount;
    postBatch = postCache - levers.batchUsd;
    batchNote = `Applied ${roundPct(
      batchDiscount,
    )} batch pricing to ${roundPct(
      batchableShare,
    )} of the post-cache spend on ${selected.name}.`;
  }

  // -------------------------------------------------------------------------
  // Lever 4: routing, only when selected is still flagship or mid-tier.
  // -------------------------------------------------------------------------
  const assumedShare = ROUTING_SHARES[line.taskType];
  const routing: RoutingAssumption = {
    taskType: line.taskType,
    assumedShareOfNonBatchable: assumedShare,
    appliedShareOfNonBatchable: 0,
    routedTrafficShare: 0,
    targetModelId: null,
    targetModelName: null,
    applied: false,
    reason: "",
  };

  let postRouting = postBatch;
  let routingTarget: ModelInfo | null = null;

  if (selected.tier === "smallest") {
    routing.reason = `${selected.name} is already the smallest-tier model; no routing step is needed.`;
  } else {
    const smallestCandidates = MODELS.filter(
      (candidate) =>
        candidate.providerId === selected.providerId &&
        candidate.tier === "smallest" &&
        meetsQualityRequirement(
          candidate,
          line.taskType,
          line.qualityRequirement,
        ),
    )
      .map((candidate) => ({
        candidate,
        cost: postCacheCostForModel(candidate, line) ?? listCostForModel(candidate, line),
      }))
      .sort((a, b) => {
        if (Math.abs(a.cost - b.cost) > EPSILON) return a.cost - b.cost;
        return a.candidate.id.localeCompare(b.candidate.id);
      });

    const target = smallestCandidates[0]?.candidate;
    if (target === undefined) {
      const providerName =
        PROVIDER_BY_ID.get(selected.providerId)?.name ?? selected.providerId;
      routing.reason = `No smallest-tier ${providerName} model meets the ${
        QUALITY_LABELS[line.qualityRequirement]
      } bar for ${TASK_LABELS[line.taskType]}, so routing saves $0.`;
    } else {
      routing.targetModelId = target.id;
      routing.targetModelName = target.name;
      const targetPostCache =
        postCacheCostForModel(target, line) ?? listCostForModel(target, line);
      const routedTrafficShare = assumedShare * (1 - batchableShare);
      const routingSaving =
        routedTrafficShare * (postCache - targetPostCache);

      if (routingSaving > EPSILON) {
        levers.routingUsd = routingSaving;
        postRouting = postBatch - routingSaving;
        routing.applied = true;
        routing.appliedShareOfNonBatchable = assumedShare;
        routing.routedTrafficShare = routedTrafficShare;
        routingTarget = target;
        routing.reason = `Assumed split: route ${roundPct(
          assumedShare,
        )} of non-batchable ${TASK_LABELS[
          line.taskType
        ].toLowerCase()} requests (${roundPct(
          routedTrafficShare,
        )} of all traffic) from ${selected.name} to ${target.name}.`;
      } else {
        routing.reason = `Routing ${TASK_LABELS[
          line.taskType
        ].toLowerCase()} requests from ${selected.name} to ${
          target.name
        } would not lower cost, so routing saves $0.`;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Lever 5: Meterline committed capacity, flat 20% off the remainder.
  // -------------------------------------------------------------------------
  levers.meterlineUsd = postRouting * METERLINE_DISCOUNT;
  const optimizedMonthlyUsd = postRouting - levers.meterlineUsd;

  levers.totalUsd =
    levers.downgradeUsd +
    levers.promptCachingUsd +
    levers.batchUsd +
    levers.routingUsd +
    levers.meterlineUsd;

  assertInvariant(
    currentMonthlyUsd,
    levers,
    optimizedMonthlyUsd,
    `${line.label} (line ${lineIndex + 1})`,
  );

  const monthlySavingsUsd = currentMonthlyUsd - optimizedMonthlyUsd;

  return {
    lineIndex,
    label: line.label,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
    currentProviderId: current.providerId,
    currentModelId: current.id,
    currentModelName: current.name,
    currentMonthlyUsd,
    selectedProviderId: selected.providerId,
    selectedModelId: selected.id,
    selectedModelName: selected.name,
    selectedTier: selected.tier,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd: monthlySavingsUsd * 12,
    levers,
    reason: buildReason({
      current,
      selected,
      currentQualifies,
      line,
      levers,
      routingTarget,
    }),
    cacheNote,
    batchNote,
    routing,
    qualityGap: !currentQualifies,
    options: buildOptions(line, current, selected),
  };
}

/**
 * Run the deterministic optimizer on a validated workload.
 * The same input always produces the same output.
 */
export function runCostEngine(workload: Workload): CostResult {
  if (workload.lines.length === 0) {
    throw new Error("A workload needs at least one line.");
  }

  const lines = workload.lines.map((line, index) => analyzeLine(line, index));

  const levers = zeroLevers();
  for (const line of lines) {
    levers.downgradeUsd += line.levers.downgradeUsd;
    levers.promptCachingUsd += line.levers.promptCachingUsd;
    levers.batchUsd += line.levers.batchUsd;
    levers.routingUsd += line.levers.routingUsd;
    levers.meterlineUsd += line.levers.meterlineUsd;
  }
  levers.totalUsd =
    levers.downgradeUsd +
    levers.promptCachingUsd +
    levers.batchUsd +
    levers.routingUsd +
    levers.meterlineUsd;

  const currentMonthlyUsd = lines.reduce(
    (sum, line) => sum + line.currentMonthlyUsd,
    0,
  );
  const optimizedMonthlyUsd = lines.reduce(
    (sum, line) => sum + line.optimizedMonthlyUsd,
    0,
  );

  assertInvariant(currentMonthlyUsd, levers, optimizedMonthlyUsd, "workload total");

  const monthlySavingsUsd = currentMonthlyUsd - optimizedMonthlyUsd;
  const isAlreadyEfficient = monthlySavingsUsd < ALREADY_EFFICIENT_THRESHOLD_USD;
  const showMeterlineCta = monthlySavingsUsd > METERLINE_CTA_THRESHOLD_USD;

  return {
    version: 1,
    currency: "USD",
    lines,
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd: monthlySavingsUsd * 12,
    savingsRate: currentMonthlyUsd > 0 ? monthlySavingsUsd / currentMonthlyUsd : 0,
    levers,
    flags: {
      showMeterlineCta,
      isAlreadyEfficient,
      leadMode: isAlreadyEfficient ? "price_drop" : "report",
    },
    leverOrder: [...LEVER_ORDER],
    assumptions: {
      routingSharesByTask: { ...ROUTING_SHARES },
      meterlineDiscount: METERLINE_DISCOUNT,
      cacheModel:
        "The first request writes the repeated prefix once; the remaining requests read it from cache. Caching is left off when it would raise the bill.",
      qualityTierMethod:
        "Flagship models are flagship on every task; mid-tier models are flagship on classification/extraction and summarisation; smallest models are mid-tier on those two tasks and smallest on the rest.",
    },
  };
}

/** Type guard used by tests and server validation helpers. */
export function isKnownProvider(value: string): value is ProviderId {
  return PROVIDER_BY_ID.has(value as ProviderId);
}

export function isKnownTaskType(value: string): value is TaskType {
  return Object.prototype.hasOwnProperty.call(ROUTING_SHARES, value);
}

export { TIER_LABELS };
