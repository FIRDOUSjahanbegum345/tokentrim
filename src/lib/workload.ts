import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  isValidModelForProvider,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import { INFERRABLE_FIELDS, type WorkloadLine } from "@/lib/types";

export const MAX_LINES = 12;
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_INPUT_TOKENS = 200_000;
export const MAX_OUTPUT_TOKENS = 100_000;
export const MAX_LABEL_LENGTH = 80;

export interface EditableWorkloadLine extends WorkloadLine {
  /** Client-only stable key for React and form field ids. */
  uid: string;
  /** Fields populated by AI inference; highlighted until edited or computed. */
  inferredFields: string[];
}

export const DEFAULT_WORKLOAD_LINES: EditableWorkloadLine[] = [
  {
    uid: "default-support",
    label: "Support chat assistant",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0.1,
    inferredFields: [],
  },
];

export const SAMPLE_WORKLOAD_LINES: EditableWorkloadLine[] = [
  {
    uid: "sample-support",
    label: "Support chat assistant",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 120_000,
    avgInputTokens: 2_400,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchableShare: 0.1,
    inferredFields: [],
  },
  {
    uid: "sample-tagging",
    label: "Nightly ticket tagging",
    providerId: "anthropic",
    modelId: "claude-fable-5-2",
    requestsPerMonth: 400_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 80,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.2,
    batchableShare: 1,
    inferredFields: [],
  },
  {
    uid: "sample-agent",
    label: "Agentic code review",
    providerId: "anthropic",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 30_000,
    avgInputTokens: 9_000,
    avgOutputTokens: 900,
    taskType: "code_generation",
    qualityRequirement: "must_stay_frontier",
    repeatedPrefixShare: 0.4,
    batchableShare: 0,
    inferredFields: [],
  },
];

/**
 * Validate and normalize untrusted line-shaped data from localStorage or an
 * AI draft. Returns null if any required field is missing or out of range.
 */
export function normalizeEditableLines(
  rawLines: unknown,
  uidPrefix: string,
  keepInferred: boolean,
): EditableWorkloadLine[] | null {
  if (!Array.isArray(rawLines) || rawLines.length < 1 || rawLines.length > MAX_LINES) {
    return null;
  }

  const normalized: EditableWorkloadLine[] = [];

  for (let index = 0; index < rawLines.length; index += 1) {
    const raw: unknown = rawLines[index];
    if (typeof raw !== "object" || raw === null) return null;
    const item = raw as Record<string, unknown>;

    const label = item.label;
    const providerId = item.providerId;
    const modelId = item.modelId;
    const requestsPerMonth = item.requestsPerMonth;
    const avgInputTokens = item.avgInputTokens;
    const avgOutputTokens = item.avgOutputTokens;
    const taskType = item.taskType;
    const qualityRequirement = item.qualityRequirement;
    const repeatedPrefixShare = item.repeatedPrefixShare;
    const batchableShare = item.batchableShare;

    if (
      typeof label !== "string" ||
      label.trim().length < 1 ||
      label.trim().length > MAX_LABEL_LENGTH
    ) {
      return null;
    }
    if (
      typeof providerId !== "string" ||
      !(PROVIDER_IDS as readonly string[]).includes(providerId)
    ) {
      return null;
    }
    if (
      typeof modelId !== "string" ||
      !isValidModelForProvider(providerId as ProviderId, modelId) ||
      getModelById(modelId) === undefined
    ) {
      return null;
    }
    if (
      typeof requestsPerMonth !== "number" ||
      !Number.isInteger(requestsPerMonth) ||
      requestsPerMonth < 1 ||
      requestsPerMonth > MAX_REQUESTS_PER_MONTH
    ) {
      return null;
    }
    if (
      typeof avgInputTokens !== "number" ||
      !Number.isInteger(avgInputTokens) ||
      avgInputTokens < 1 ||
      avgInputTokens > MAX_INPUT_TOKENS
    ) {
      return null;
    }
    if (
      typeof avgOutputTokens !== "number" ||
      !Number.isInteger(avgOutputTokens) ||
      avgOutputTokens < 1 ||
      avgOutputTokens > MAX_OUTPUT_TOKENS
    ) {
      return null;
    }
    if (
      typeof taskType !== "string" ||
      !(TASK_TYPES as readonly string[]).includes(taskType)
    ) {
      return null;
    }
    if (
      typeof qualityRequirement !== "string" ||
      !(QUALITY_REQUIREMENTS as readonly string[]).includes(qualityRequirement)
    ) {
      return null;
    }
    if (
      typeof repeatedPrefixShare !== "number" ||
      !Number.isFinite(repeatedPrefixShare) ||
      repeatedPrefixShare < 0 ||
      repeatedPrefixShare > 1
    ) {
      return null;
    }
    if (
      typeof batchableShare !== "number" ||
      !Number.isFinite(batchableShare) ||
      batchableShare < 0 ||
      batchableShare > 1
    ) {
      return null;
    }

    const inferredFields: string[] =
      keepInferred && Array.isArray(item.inferredFields)
        ? Array.from(
            new Set(
              item.inferredFields.filter(
                (field): field is string =>
                  typeof field === "string" &&
                  (INFERRABLE_FIELDS as readonly string[]).includes(field),
              ),
            ),
          )
        : [];

    normalized.push({
      uid: `${uidPrefix}-${index}`,
      label: label.trim(),
      providerId: providerId as ProviderId,
      modelId,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens,
      taskType: taskType as TaskType,
      qualityRequirement: qualityRequirement as QualityRequirement,
      repeatedPrefixShare,
      batchableShare,
      inferredFields,
    });
  }

  return normalized;
}

/** Strip client-only fields before sending or calculating. */
export function toWorkloadPayload(lines: EditableWorkloadLine[]): WorkloadLine[] {
  return lines.map((line) => ({
    label: line.label.trim(),
    providerId: line.providerId,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  }));
}

/**
 * Client-side mirror of the important Zod constraints. Returns human-readable
 * problems; an empty list means the workload is ready to calculate.
 */
export function validateEditableWorkload(
  lines: EditableWorkloadLine[],
): string[] {
  const problems: string[] = [];

  if (lines.length === 0) {
    problems.push("Add at least one workload line.");
    return problems;
  }
  if (lines.length > MAX_LINES) {
    problems.push(`Use ${MAX_LINES} workload lines or fewer.`);
  }

  lines.forEach((line, index) => {
    const prefix = `Line ${index + 1}`;
    if (line.label.trim().length === 0) {
      problems.push(`${prefix}: add a label.`);
    } else if (line.label.trim().length > MAX_LABEL_LENGTH) {
      problems.push(`${prefix}: keep the label under ${MAX_LABEL_LENGTH} characters.`);
    }

    if (!PROVIDER_IDS.includes(line.providerId)) {
      problems.push(`${prefix}: choose a provider.`);
    }
    if (
      !isValidModelForProvider(line.providerId, line.modelId) ||
      getModelById(line.modelId) === undefined
    ) {
      problems.push(`${prefix}: choose a model that belongs to the selected provider.`);
    }

    if (
      !Number.isInteger(line.requestsPerMonth) ||
      line.requestsPerMonth < 1 ||
      line.requestsPerMonth > MAX_REQUESTS_PER_MONTH
    ) {
      problems.push(
        `${prefix}: monthly requests must be a whole number from 1 to ${MAX_REQUESTS_PER_MONTH.toLocaleString("en-US")}.`,
      );
    }
    if (
      !Number.isInteger(line.avgInputTokens) ||
      line.avgInputTokens < 1 ||
      line.avgInputTokens > MAX_INPUT_TOKENS
    ) {
      problems.push(
        `${prefix}: average input tokens must be a whole number from 1 to ${MAX_INPUT_TOKENS.toLocaleString("en-US")}.`,
      );
    }
    if (
      !Number.isInteger(line.avgOutputTokens) ||
      line.avgOutputTokens < 1 ||
      line.avgOutputTokens > MAX_OUTPUT_TOKENS
    ) {
      problems.push(
        `${prefix}: average output tokens must be a whole number from 1 to ${MAX_OUTPUT_TOKENS.toLocaleString("en-US")}.`,
      );
    }
    if (
      !Number.isFinite(line.repeatedPrefixShare) ||
      line.repeatedPrefixShare < 0 ||
      line.repeatedPrefixShare > 1
    ) {
      problems.push(`${prefix}: repeated prefix share must be between 0 and 100%.`);
    }
    if (
      !Number.isFinite(line.batchableShare) ||
      line.batchableShare < 0 ||
      line.batchableShare > 1
    ) {
      problems.push(`${prefix}: batchable share must be between 0 and 100%.`);
    }
  });

  return problems;
}
