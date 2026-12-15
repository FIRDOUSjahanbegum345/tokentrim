import { describe, expect, it } from "vitest";

import {
  MODELS,
  ROUTING_SHARES,
  getModelById,
  meetsQualityRequirement,
  type TaskType,
} from "@/data/models";
import {
  listCostForModel,
  postCacheCostForModel,
  runCostEngine,
} from "@/lib/cost-engine";
import type { WorkloadLine } from "@/lib/types";

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    label: "Support chat assistant",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0,
    // Default to fully batchable so routing (non-batchable only) is $0 and
    // downgrade/caching arithmetic is easy to isolate.
    batchableShare: 1,
    ...overrides,
  };
}

function model(id: string) {
  const found = getModelById(id);
  if (found === undefined) {
    throw new Error(`Test referenced unknown model ${id}`);
  }
  return found;
}

function sampleLines(): WorkloadLine[] {
  return [
    line({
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
    }),
    line({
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
    }),
    line({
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
    }),
  ];
}

describe("TokenTrim cost engine", () => {
  it("computes the baseline from exact input and output token math", () => {
    // 100,000 requests x (2,000 input tokens x $8/1M + 500 output tokens x $40/1M)
    // = $1,600 input + $2,000 output = $3,600.
    const expected = (100_000 * 2_000 * 8 + 100_000 * 500 * 40) / 1_000_000;
    expect(expected).toBe(3_600);

    const result = runCostEngine({
      lines: [line({ repeatedPrefixShare: 0, batchableShare: 0 })],
    });
    const only = result.lines[0]!;

    expect(only.currentModelId).toBe("gpt-6.3-astra");
    expect(only.currentMonthlyUsd).toBeCloseTo(3_600, 9);
    expect(result.currentMonthlyUsd).toBeCloseTo(3_600, 9);
    expect(result.lines).toHaveLength(1);
  });

  it("downgrade honors each quality requirement and picks the cheapest qualifying model", () => {
    const currentMonthly = 3_600;
    const cases = [
      {
        qualityRequirement: "must_stay_frontier",
        expectedModelId: "openai/gpt-oss-120b",
        expectedTier: "flagship",
        expectedListUsd: 101.5,
      },
      {
        qualityRequirement: "good_enough",
        expectedModelId: "mistral-small-4-0-26-03",
        expectedTier: "mid",
        expectedListUsd: 60,
      },
      {
        qualityRequirement: "cheapest_that_works",
        expectedModelId: "ministral-3-3b-25-12",
        expectedTier: "smallest",
        expectedListUsd: 25,
      },
    ] as const;

    for (const testCase of cases) {
      const workloadLine = line({
        qualityRequirement: testCase.qualityRequirement,
      });
      const output = runCostEngine({ lines: [workloadLine] }).lines[0]!;
      const selected = model(output.selectedModelId);

      expect(output.selectedModelId).toBe(testCase.expectedModelId);
      expect(output.selectedTier).toBe(testCase.expectedTier);
      expect(selected.tier).toBe(testCase.expectedTier);
      expect(
        meetsQualityRequirement(
          selected,
          workloadLine.taskType,
          workloadLine.qualityRequirement,
        ),
      ).toBe(true);

      const selectedListCost = listCostForModel(selected, workloadLine);
      expect(selectedListCost).toBeCloseTo(testCase.expectedListUsd, 9);
      expect(selectedListCost).toBeLessThanOrEqual(output.currentMonthlyUsd);

      // With no repeated prefix and 100% batchable traffic, caching and
      // routing are $0, so the downgrade lever is exactly the list saving.
      expect(output.levers.downgradeUsd).toBeCloseTo(
        currentMonthly - testCase.expectedListUsd,
        9,
      );
      expect(output.levers.promptCachingUsd).toBe(0);
      expect(output.levers.routingUsd).toBe(0);
    }
  });

  it("never upgrades to a pricier model, even when the current model misses the quality bar", () => {
    // GPT-6 Luna costs $45/month here. The cheapest good-enough chat model,
    // Mistral Small 4, costs $60/month, so the engine keeps Luna and flags
    // the quality gap instead of forcing a price increase.
    const workloadLine = line({
      modelId: "gpt-6-luna",
      qualityRequirement: "good_enough",
    });
    const output = runCostEngine({ lines: [workloadLine] }).lines[0]!;

    expect(output.currentModelId).toBe("gpt-6-luna");
    expect(output.selectedModelId).toBe("gpt-6-luna");
    expect(output.qualityGap).toBe(true);
    expect(output.levers.downgradeUsd).toBe(0);
    expect(output.currentMonthlyUsd).toBeCloseTo(45, 9);
    expect(output.optimizedMonthlyUsd).toBeLessThanOrEqual(
      output.currentMonthlyUsd,
    );
    expect(output.reason).toContain("never recommends a pricier model");
  });

  it("applies prompt caching only to the post-downgrade model", () => {
    const workloadLine = line({
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 1,
      batchableShare: 1,
    });
    const output = runCostEngine({ lines: [workloadLine] }).lines[0]!;

    const selected = model("openai/gpt-oss-120b");
    const replaced = model("gpt-6.3-astra");
    expect(output.selectedModelId).toBe(selected.id);

    const selectedList = listCostForModel(selected, workloadLine);
    const selectedCached = postCacheCostForModel(selected, workloadLine);
    const replacedCached = postCacheCostForModel(replaced, workloadLine);
    expect(selectedCached).not.toBeNull();
    expect(replacedCached).not.toBeNull();

    // GPT-OSS 120B list cost here is $101.50. With a 100% repeated prefix:
    //   first request write: 2,000 x $0.33/1M = $0.00066
    //   later reads: 99,999 x 2,000 x $0.17/1M = $33.99966
    //   output: 100,000 x 500 x $0.71/1M = $35.50
    //   total cached cost = $69.50032, so caching saves $31.99968.
    expect(selectedList).toBeCloseTo(101.5, 9);
    expect(selectedCached!).toBeCloseTo(69.50032, 9);
    expect(selectedList - selectedCached!).toBeCloseTo(31.99968, 6);

    expect(output.levers.downgradeUsd).toBeCloseTo(3_600 - selectedList, 9);
    expect(output.levers.promptCachingUsd).toBeCloseTo(31.99968, 6);
    expect(output.cacheNote).toContain("GPT-OSS 120B");

    // If caching had been computed on the replaced GPT-6.3 Astra, the saving
    // would be about $1,520 instead of the correct ~$32 on the selected model.
    expect(output.levers.promptCachingUsd).not.toBeCloseTo(
      3_600 - replacedCached!,
      2,
    );
  });

  it("leaves prompt caching off with exactly $0 when it would not lower the bill", () => {
    // One request: the cache-write cost cannot be recovered, so the cache
    // candidate equals the uncached cost and the engine leaves caching off.
    const workloadLine = line({
      qualityRequirement: "must_stay_frontier",
      requestsPerMonth: 1,
      repeatedPrefixShare: 1,
      batchableShare: 1,
    });
    const output = runCostEngine({ lines: [workloadLine] }).lines[0]!;

    expect(output.selectedModelId).toBe("openai/gpt-oss-120b");
    expect(output.levers.promptCachingUsd).toBe(0);
    expect(output.cacheNote.toLowerCase()).toContain("left off");
  });

  it("sets caching to $0 and gives the provider reason when the selected model has no cache price", () => {
    const workloadLine = line({
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchableShare: 1,
    });
    const output = runCostEngine({ lines: [workloadLine] }).lines[0]!;

    expect(output.selectedModelId).toBe("ministral-3-3b-25-12");
    expect(output.levers.promptCachingUsd).toBe(0);
    expect(output.cacheNote).toContain("no cached-input price");
  });

  it("never double-counts: baseline minus the sum of levers equals optimized", () => {
    const result = runCostEngine({ lines: sampleLines() });
    const { levers } = result;

    expect(result.optimizedMonthlyUsd).toBeGreaterThanOrEqual(0);
    expect(
      Math.abs(
        result.currentMonthlyUsd -
          levers.totalUsd -
          result.optimizedMonthlyUsd,
      ),
    ).toBeLessThan(1e-6);

    const leverSum =
      levers.downgradeUsd +
      levers.promptCachingUsd +
      levers.batchUsd +
      levers.routingUsd +
      levers.meterlineUsd;
    expect(Math.abs(leverSum - levers.totalUsd)).toBeLessThan(1e-9);

    const lineLeverSum = result.lines.reduce(
      (sum, item) => sum + item.levers.totalUsd,
      0,
    );
    expect(Math.abs(lineLeverSum - levers.totalUsd)).toBeLessThan(1e-6);
    expect(
      Math.abs(
        result.lines.reduce((sum, item) => sum + item.currentMonthlyUsd, 0) -
          result.currentMonthlyUsd,
      ),
    ).toBeLessThan(1e-6);
    expect(
      Math.abs(
        result.lines.reduce((sum, item) => sum + item.optimizedMonthlyUsd, 0) -
          result.optimizedMonthlyUsd,
      ),
    ).toBeLessThan(1e-6);

    for (const item of result.lines) {
      expect(item.optimizedMonthlyUsd).toBeGreaterThanOrEqual(0);
      expect(
        Math.abs(
          item.currentMonthlyUsd -
            item.levers.totalUsd -
            item.optimizedMonthlyUsd,
        ),
      ).toBeLessThan(1e-6);
      const perLineLeverSum =
        item.levers.downgradeUsd +
        item.levers.promptCachingUsd +
        item.levers.batchUsd +
        item.levers.routingUsd +
        item.levers.meterlineUsd;
      expect(Math.abs(perLineLeverSum - item.levers.totalUsd)).toBeLessThan(
        1e-9,
      );
    }

    expect(result.annualSavingsUsd).toBeCloseTo(result.monthlySavingsUsd * 12, 9);
    expect(result.monthlySavingsUsd).toBeCloseTo(
      result.currentMonthlyUsd - result.optimizedMonthlyUsd,
      9,
    );
  });

  it("marks under $50/month savings as already efficient and switches to the price-drop signup", () => {
    // Ministral 3B at 500k requests x 1,000 input + 1,000 output = $100/mo.
    // No downgrade, no cache price, not batchable, already smallest-tier:
    // only Meterline's 20% applies, saving $20/month (< $50).
    const workloadLine = line({
      providerId: "mistral",
      modelId: "ministral-3-3b-25-12",
      taskType: "chat",
      qualityRequirement: "cheapest_that_works",
      requestsPerMonth: 500_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      repeatedPrefixShare: 0.5,
      batchableShare: 0,
    });
    const result = runCostEngine({ lines: [workloadLine] });

    expect(result.currentMonthlyUsd).toBeCloseTo(100, 9);
    expect(result.monthlySavingsUsd).toBeCloseTo(20, 9);
    expect(result.monthlySavingsUsd).toBeLessThan(50);
    expect(result.levers.downgradeUsd).toBe(0);
    expect(result.levers.promptCachingUsd).toBe(0);
    expect(result.levers.batchUsd).toBe(0);
    expect(result.levers.routingUsd).toBe(0);
    expect(result.levers.meterlineUsd).toBeCloseTo(20, 9);

    expect(result.flags.isAlreadyEfficient).toBe(true);
    expect(result.flags.showMeterlineCta).toBe(false);
    expect(result.flags.leadMode).toBe("price_drop");
  });

  it("sets the Meterline CTA flag when monthly savings are over $1,000", () => {
    const workloadLine = line({
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      repeatedPrefixShare: 0,
      batchableShare: 0,
    });
    const result = runCostEngine({ lines: [workloadLine] });

    expect(result.currentMonthlyUsd).toBeCloseTo(36_000, 6);
    expect(result.monthlySavingsUsd).toBeGreaterThan(1_000);
    expect(result.annualSavingsUsd).toBeCloseTo(
      result.monthlySavingsUsd * 12,
      6,
    );
    expect(result.flags.showMeterlineCta).toBe(true);
    expect(result.flags.isAlreadyEfficient).toBe(false);
    expect(result.flags.leadMode).toBe("report");
  });

  it("applies Meterline's flat 20% only to the remainder after earlier levers", () => {
    const output = runCostEngine({
      lines: [
        line({
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0,
          batchableShare: 0,
        }),
      ],
    }).lines[0]!;

    const beforeMeterline =
      output.currentMonthlyUsd -
      (output.levers.downgradeUsd +
        output.levers.promptCachingUsd +
        output.levers.batchUsd +
        output.levers.routingUsd);

    expect(output.levers.meterlineUsd).toBeCloseTo(beforeMeterline * 0.2, 9);
    expect(output.optimizedMonthlyUsd).toBeCloseTo(beforeMeterline * 0.8, 9);
  });

  it("documents the routing shares and only routes when a same-provider smallest model still qualifies", () => {
    expect(ROUTING_SHARES).toEqual({
      chat: 0.35,
      rag_qa: 0.35,
      classification_extraction: 0.5,
      summarisation: 0.5,
      code_generation: 0.2,
      agentic_multistep: 0.2,
    });

    // Good-enough chat selects Mistral Small 4 (mid-tier), but Mistral's
    // smallest model (Ministral 3B) is only "smallest" quality on chat, so it
    // is not a qualifying routing target and routing stays at $0.
    const chatLine = line({
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    });
    const chatOutput = runCostEngine({ lines: [chatLine] }).lines[0]!;
    expect(chatOutput.selectedModelId).toBe("mistral-small-4-0-26-03");
    expect(chatOutput.selectedTier).toBe("mid");
    expect(chatOutput.routing.applied).toBe(false);
    expect(chatOutput.routing.targetModelId).toBeNull();
    expect(chatOutput.levers.routingUsd).toBe(0);
    expect(chatOutput.routing.reason).toContain("No smallest-tier");

    // Wherever routing IS applied, every documented condition must hold.
    const sample = runCostEngine({ lines: sampleLines() });
    for (const item of sample.lines) {
      expect(item.routing.assumedShareOfNonBatchable).toBe(
        ROUTING_SHARES[item.taskType],
      );
      if (item.routing.applied) {
        expect(item.selectedTier).not.toBe("smallest");
        const target = model(item.routing.targetModelId ?? "");
        expect(target.providerId).toBe(item.selectedProviderId);
        expect(target.tier).toBe("smallest");
        expect(
          meetsQualityRequirement(
            target,
            item.taskType,
            item.qualityRequirement,
          ),
        ).toBe(true);
        expect(item.routing.routedTrafficShare).toBeCloseTo(
          ROUTING_SHARES[item.taskType] * (1 - item.batchableShare),
          9,
        );
        expect(item.levers.routingUsd).toBeGreaterThan(0);
      } else {
        expect(item.levers.routingUsd).toBe(0);
      }
    }
  });

  it("is deterministic and gives each line up to three qualifying options with trade-offs", () => {
    const first = runCostEngine({ lines: sampleLines() });
    const second = runCostEngine({ lines: sampleLines() });

    expect(second).toEqual(first);
    expect(first.lines).toHaveLength(3);
    expect(first.leverOrder).toHaveLength(5);
    expect(first.assumptions.routingSharesByTask).toEqual(ROUTING_SHARES);
    expect(first.assumptions.meterlineDiscount).toBe(0.2);

    const taskTypes: TaskType[] = [
      "chat",
      "classification_extraction",
      "summarisation",
      "code_generation",
      "rag_qa",
      "agentic_multistep",
    ];
    expect(first.assumptions.routingSharesByTask).toHaveProperty(taskTypes[4]);

    for (const item of first.lines) {
      expect(item.options.length).toBeGreaterThanOrEqual(1);
      expect(item.options.length).toBeLessThanOrEqual(3);

      const prices = item.options.map((option) => option.monthlyUsd);
      expect([...prices].sort((a, b) => a - b)).toEqual(prices);

      for (const option of item.options) {
        const optionModel = model(option.modelId);
        expect(
          meetsQualityRequirement(
            optionModel,
            item.taskType,
            item.qualityRequirement,
          ),
        ).toBe(true);
        expect(option.monthlyUsd).toBeCloseTo(
          listCostForModel(optionModel, {
            requestsPerMonth: item.requestsPerMonth,
            avgInputTokens: item.avgInputTokens,
            avgOutputTokens: item.avgOutputTokens,
          }),
          9,
        );
        expect(option.tradeOff.length).toBeGreaterThan(0);
        expect(option.providerName.length).toBeGreaterThan(0);
      }

      expect(item.reason.endsWith(".")).toBe(true);
      expect(item.cacheNote.length).toBeGreaterThan(0);
      expect(item.batchNote.length).toBeGreaterThan(0);
      expect(item.selectedTier).toBe(
        model(item.selectedModelId).tier,
      );
    }

    // All catalog models are linked to valid providers and tasks.
    for (const item of MODELS) {
      expect(item.pricing.inputPerM).toBeGreaterThan(0);
      expect(item.pricing.outputPerM).toBeGreaterThan(0);
      expect(item.pricing.batchDiscount).toBeGreaterThanOrEqual(0);
      expect(item.pricing.batchDiscount).toBeLessThan(1);
    }
  });
});
