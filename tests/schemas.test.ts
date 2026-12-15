import { describe, expect, it } from "vitest";

import { runCostEngine } from "@/lib/cost-engine";
import {
  costResultSchema,
  intakeDraftSchema,
  intakeRequestSchema,
  publicReportSchema,
  reportRequestSchema,
  workloadSchema,
} from "@/lib/schemas";
import type { WorkloadLine } from "@/lib/types";

const validLine = {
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
} satisfies WorkloadLine;

describe("Zod schemas", () => {
  it("accepts a valid workload and rejects a model from another provider", () => {
    const ok = workloadSchema.safeParse({ lines: [validLine] });
    expect(ok.success).toBe(true);

    const mismatched = workloadSchema.safeParse({
      lines: [{ ...validLine, providerId: "anthropic" }],
    });
    expect(mismatched.success).toBe(false);
    if (!mismatched.success) {
      expect(mismatched.error.issues[0]?.path).toEqual([
        "lines",
        0,
        "modelId",
      ]);
      expect(mismatched.error.issues[0]?.message).toBe(
        "Choose a model that belongs to the selected provider.",
      );
    }
  });

  it("rejects out-of-range numbers, unknown fields, and more than 12 lines", () => {
    expect(
      workloadSchema.safeParse({
        lines: [{ ...validLine, requestsPerMonth: 0 }],
      }).success,
    ).toBe(false);
    expect(
      workloadSchema.safeParse({
        lines: [{ ...validLine, avgInputTokens: 1.5 }],
      }).success,
    ).toBe(false);
    expect(
      workloadSchema.safeParse({
        lines: [{ ...validLine, repeatedPrefixShare: 1.2 }],
      }).success,
    ).toBe(false);
    expect(
      workloadSchema.safeParse({
        lines: [{ ...validLine, batchableShare: -0.1 }],
      }).success,
    ).toBe(false);
    expect(
      workloadSchema.safeParse({
        lines: [{ ...validLine, extra: "nope" }],
      }).success,
    ).toBe(false);

    const thirteen = Array.from({ length: 13 }, (_, index) => ({
      ...validLine,
      label: `Line ${index + 1}`,
    }));
    expect(workloadSchema.safeParse({ lines: thirteen }).success).toBe(false);

    const twelve = Array.from({ length: 12 }, (_, index) => ({
      ...validLine,
      label: `Line ${index + 1}`,
    }));
    expect(workloadSchema.safeParse({ lines: twelve }).success).toBe(true);
  });

  it("enforces the 1500-character limit on plain-English intake", () => {
    expect(
      intakeRequestSchema.safeParse({ text: "a".repeat(1500) }).success,
    ).toBe(true);
    expect(
      intakeRequestSchema.safeParse({ text: "a".repeat(1501) }).success,
    ).toBe(false);
    expect(
      intakeRequestSchema.safeParse({ text: "   too short   " }).success,
    ).toBe(false);
    expect(
      intakeRequestSchema.safeParse({ text: "short", extra: true }).success,
    ).toBe(false);
  });

  it("validates AI drafts strictly and de-duplicates inferredFields", () => {
    const parsed = intakeDraftSchema.safeParse({
      lines: [
        {
          ...validLine,
          inferredFields: [
            "requestsPerMonth",
            "requestsPerMonth",
            "taskType",
          ],
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.lines[0]?.inferredFields).toEqual([
        "requestsPerMonth",
        "taskType",
      ]);
    }

    expect(
      intakeDraftSchema.safeParse({
        lines: [{ ...validLine, inferredFields: ["notAField"] }],
      }).success,
    ).toBe(false);
    expect(
      intakeDraftSchema.safeParse({
        lines: [{ ...validLine, inferredFields: [], notes: "extra" }],
      }).success,
    ).toBe(false);
    expect(
      intakeDraftSchema.safeParse({
        lines: [{ ...validLine, inferredFields: [], providerId: "anthropic" }],
      }).success,
    ).toBe(false);
    expect(intakeDraftSchema.safeParse({ lines: [] }).success).toBe(false);
  });

  it("applies report defaults, normalizes email, and strips empty optional fields", () => {
    const parsed = reportRequestSchema.safeParse({
      email: "  Person@Example.COM ",
      companyName: "   ",
      role: "Head of Engineering",
      website: "",
      workload: { lines: [validLine] },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("person@example.com");
      expect(parsed.data.companyName).toBeUndefined();
      expect(parsed.data.role).toBe("Head of Engineering");
      expect(parsed.data.monthlySpendBand).toBeUndefined();
      expect(parsed.data.website).toBe("");
      expect(parsed.data.intent).toBe("report");
    }

    const withBand = reportRequestSchema.safeParse({
      email: "person@example.com",
      monthlySpendBand: "5k_25k",
      website: "https://spam.example",
      intent: "price_drop",
      workload: { lines: [validLine] },
    });
    expect(withBand.success).toBe(true);
    if (withBand.success) {
      expect(withBand.data.monthlySpendBand).toBe("5k_25k");
      expect(withBand.data.website).toBe("https://spam.example");
      expect(withBand.data.intent).toBe("price_drop");
    }
  });

  it("rejects bad emails, unknown report fields, and unknown spend bands", () => {
    expect(
      reportRequestSchema.safeParse({
        email: "not-an-email",
        workload: { lines: [validLine] },
      }).success,
    ).toBe(false);
    expect(
      reportRequestSchema.safeParse({
        email: "person@example.com",
        workload: { lines: [validLine] },
        result: { optimizedMonthlyUsd: 1 },
      }).success,
    ).toBe(false);
    expect(
      reportRequestSchema.safeParse({
        email: "person@example.com",
        monthlySpendBand: "one_million",
        workload: { lines: [validLine] },
      }).success,
    ).toBe(false);
  });

  it("validates stored cost results and keeps public reports PII-free", () => {
    const result = runCostEngine({ lines: [validLine] });
    expect(costResultSchema.safeParse(result).success).toBe(true);

    const publicReport = {
      slug: "AbCdEf123456",
      createdAt: "2026-12-15T12:00:00.000Z",
      workload: { lines: [validLine] },
      result,
    };
    expect(publicReportSchema.safeParse(publicReport).success).toBe(true);

    // The public schema is strict: leaking private lead fields is rejected.
    const leaked = {
      ...publicReport,
      email: "private@example.com",
      companyName: "Private Co",
    };
    expect(publicReportSchema.safeParse(leaked).success).toBe(false);

    // Cost results with an unknown lever shape are rejected too.
    expect(
      costResultSchema.safeParse({ ...result, currentMonthlyUsd: "free" })
        .success,
    ).toBe(false);
    expect(
      publicReportSchema.safeParse({
        ...publicReport,
        slug: "short",
      }).success,
    ).toBe(false);
  });
});
