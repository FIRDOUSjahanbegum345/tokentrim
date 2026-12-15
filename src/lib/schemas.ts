import { z } from "zod";

import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  QUALITY_TIERS,
  TASK_TYPES,
  isValidModelForProvider,
} from "@/data/models";
import type {
  CostResult,
  LineResult,
  PublicReport,
  Workload,
  WorkloadLine,
} from "@/lib/types";
import { INFERRABLE_FIELDS } from "@/lib/types";
import {
  MAX_INPUT_TOKENS,
  MAX_LABEL_LENGTH,
  MAX_LINES,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
} from "@/lib/workload";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const SLUG_PATTERN = /^[A-Za-z0-9_-]{10,32}$/;

export const MONTHLY_SPEND_BANDS = [
  "under_1k",
  "1k_5k",
  "5k_25k",
  "25k_100k",
  "over_100k",
  "not_sure",
] as const;

export type MonthlySpendBand = (typeof MONTHLY_SPEND_BANDS)[number];

export const providerIdSchema = z.enum(PROVIDER_IDS);
export const taskTypeSchema = z.enum(TASK_TYPES);
export const qualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);
export const qualityTierSchema = z.enum(QUALITY_TIERS);

// ---------------------------------------------------------------------------
// Workload
// ---------------------------------------------------------------------------

const workloadLineFields = {
  label: z
    .string()
    .trim()
    .min(1, "Add a short label for this workload line.")
    .max(MAX_LABEL_LENGTH, `Keep the label under ${MAX_LABEL_LENGTH} characters.`),
  providerId: providerIdSchema,
  modelId: z.string().trim().min(1, "Choose a model.").max(80),
  requestsPerMonth: z
    .number()
    .int("Monthly requests must be a whole number.")
    .min(1, "Monthly requests must be at least 1.")
    .max(MAX_REQUESTS_PER_MONTH, "Monthly requests are too large."),
  avgInputTokens: z
    .number()
    .int("Average input tokens must be a whole number.")
    .min(1, "Average input tokens must be at least 1.")
    .max(MAX_INPUT_TOKENS, "Average input tokens are too large."),
  avgOutputTokens: z
    .number()
    .int("Average output tokens must be a whole number.")
    .min(1, "Average output tokens must be at least 1.")
    .max(MAX_OUTPUT_TOKENS, "Average output tokens are too large."),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixShare: z
    .number()
    .min(0, "Repeated prefix share must be between 0 and 1.")
    .max(1, "Repeated prefix share must be between 0 and 1."),
  batchableShare: z
    .number()
    .min(0, "Batchable share must be between 0 and 1.")
    .max(1, "Batchable share must be between 0 and 1."),
};

function validateModelPair(
  line: { providerId: string; modelId: string },
  ctx: z.RefinementCtx,
): void {
  if (
    !isValidModelForProvider(
      line.providerId as (typeof PROVIDER_IDS)[number],
      line.modelId,
    )
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["modelId"],
      message: "Choose a model that belongs to the selected provider.",
    });
  }
}

export const workloadLineSchema = z
  .object(workloadLineFields)
  .strict()
  .superRefine(validateModelPair) satisfies z.ZodType<WorkloadLine>;

export const workloadSchema = z
  .object({
    lines: z
      .array(workloadLineSchema)
      .min(1, "Add at least one workload line.")
      .max(MAX_LINES, `Use ${MAX_LINES} workload lines or fewer.`),
  })
  .strict() satisfies z.ZodType<Workload>;

// ---------------------------------------------------------------------------
// Intake (the only LLM call)
// ---------------------------------------------------------------------------

export const intakeRequestSchema = z
  .object({
    text: z
      .string()
      .max(1500, "Plain-English intake is limited to 1500 characters.")
      .trim()
      .min(10, "Describe your workload in at least 10 characters."),
  })
  .strict();

export type IntakeRequest = z.infer<typeof intakeRequestSchema>;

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

export type IntakeDraftLine = z.infer<typeof intakeDraftLineSchema>;
export type IntakeDraft = z.infer<typeof intakeDraftSchema>;

// ---------------------------------------------------------------------------
// Lead capture + report creation
// ---------------------------------------------------------------------------

export const reportRequestSchema = z
  .object({
    email: z
      .string()
      .trim()
      .max(254, "Email address is too long.")
      .regex(EMAIL_PATTERN, "Enter a valid email address.")
      .transform((value) => value.toLowerCase()),
    companyName: z
      .string()
      .trim()
      .max(120, "Company name is too long.")
      .optional()
      .transform((value) => (value ? value : undefined)),
    role: z
      .string()
      .trim()
      .max(120, "Role is too long.")
      .optional()
      .transform((value) => (value ? value : undefined)),
    monthlySpendBand: z.enum(MONTHLY_SPEND_BANDS).optional(),
    /** Hidden honeypot field. Real users leave it empty. */
    website: z.string().max(200).optional().default(""),
    intent: z.enum(["report", "price_drop"]).optional().default("report"),
    workload: workloadSchema,
  })
  .strict();

export type ReportRequest = z.infer<typeof reportRequestSchema>;

/** Public-safe row shape. Deliberately omits email and companyName. */
export const publicReportSchema = z
  .object({
    slug: z.string().regex(SLUG_PATTERN),
    createdAt: z.string(),
    workload: workloadSchema,
    result: z.lazy(() => costResultSchema),
  })
  .strict() satisfies z.ZodType<PublicReport>;

// ---------------------------------------------------------------------------
// Stored cost result validation
// ---------------------------------------------------------------------------

const leverAmountsSchema = z
  .object({
    downgradeUsd: z.number(),
    promptCachingUsd: z.number(),
    batchUsd: z.number(),
    routingUsd: z.number(),
    meterlineUsd: z.number(),
    totalUsd: z.number(),
  })
  .strict();

const modelOptionSchema = z
  .object({
    modelId: z.string(),
    providerId: providerIdSchema,
    providerName: z.string(),
    name: z.string(),
    tier: qualityTierSchema,
    taskQuality: qualityTierSchema,
    monthlyUsd: z.number(),
    isCurrent: z.boolean(),
    isRecommended: z.boolean(),
    tradeOff: z.string(),
  })
  .strict();

const routingAssumptionSchema = z
  .object({
    taskType: taskTypeSchema,
    assumedShareOfNonBatchable: z.number(),
    appliedShareOfNonBatchable: z.number(),
    routedTrafficShare: z.number(),
    targetModelId: z.string().nullable(),
    targetModelName: z.string().nullable(),
    applied: z.boolean(),
    reason: z.string(),
  })
  .strict();

const lineResultSchema = z
  .object({
    lineIndex: z.number().int().min(0),
    label: z.string(),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    requestsPerMonth: z.number(),
    avgInputTokens: z.number(),
    avgOutputTokens: z.number(),
    repeatedPrefixShare: z.number(),
    batchableShare: z.number(),
    currentProviderId: providerIdSchema,
    currentModelId: z.string(),
    currentModelName: z.string(),
    currentMonthlyUsd: z.number(),
    selectedProviderId: providerIdSchema,
    selectedModelId: z.string(),
    selectedModelName: z.string(),
    selectedTier: qualityTierSchema,
    optimizedMonthlyUsd: z.number(),
    monthlySavingsUsd: z.number(),
    annualSavingsUsd: z.number(),
    levers: leverAmountsSchema,
    reason: z.string(),
    cacheNote: z.string(),
    batchNote: z.string(),
    routing: routingAssumptionSchema,
    qualityGap: z.boolean(),
    options: z.array(modelOptionSchema),
  })
  .strict() satisfies z.ZodType<LineResult>;

const assumptionsSchema = z
  .object({
    routingSharesByTask: z
      .object({
        chat: z.number(),
        classification_extraction: z.number(),
        summarisation: z.number(),
        code_generation: z.number(),
        rag_qa: z.number(),
        agentic_multistep: z.number(),
      })
      .strict(),
    meterlineDiscount: z.number(),
    cacheModel: z.string(),
    qualityTierMethod: z.string(),
  })
  .strict();

export const costResultSchema = z
  .object({
    version: z.literal(1),
    currency: z.literal("USD"),
    lines: z.array(lineResultSchema).min(1),
    currentMonthlyUsd: z.number(),
    optimizedMonthlyUsd: z.number(),
    monthlySavingsUsd: z.number(),
    annualSavingsUsd: z.number(),
    savingsRate: z.number(),
    levers: leverAmountsSchema,
    flags: z
      .object({
        showMeterlineCta: z.boolean(),
        isAlreadyEfficient: z.boolean(),
        leadMode: z.enum(["report", "price_drop"]),
      })
      .strict(),
    leverOrder: z.array(z.string()),
    assumptions: assumptionsSchema,
  })
  .strict() satisfies z.ZodType<CostResult>;

export type StoredCostResult = z.infer<typeof costResultSchema>;

// ---------------------------------------------------------------------------
// Helpers for the server layer
// ---------------------------------------------------------------------------

export function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? "The request could not be validated.";
}
