"use client";

import { LeadForm } from "@/components/lead-form";
import { LeverChart } from "@/components/lever-chart";
import { LineBreakdown } from "@/components/line-breakdown";
import { EfficientNotice, MeterlineCta } from "@/components/meterline-cta";
import { ResultHero } from "@/components/result-hero";
import type { CostResult, WorkloadLine } from "@/lib/types";

export function ResultsPanel({
  result,
  workload,
}: {
  result: CostResult;
  workload: WorkloadLine[];
}) {
  const leadFormKey = [
    result.currentMonthlyUsd.toFixed(6),
    result.optimizedMonthlyUsd.toFixed(6),
    result.levers.totalUsd.toFixed(6),
    result.lines.length,
  ].join("|");

  return (
    <section
      id="results"
      aria-labelledby="results-heading"
      className="mt-10 scroll-mt-4 sm:mt-12"
    >
      <ResultHero result={result} headingId="results-heading" />

      {result.flags.showMeterlineCta || result.flags.isAlreadyEfficient ? (
        <div className="mt-5">
          {result.flags.showMeterlineCta ? (
            <MeterlineCta
              monthlySavingsUsd={result.monthlySavingsUsd}
              annualSavingsUsd={result.annualSavingsUsd}
            />
          ) : null}
          {result.flags.isAlreadyEfficient ? (
            <EfficientNotice monthlySavingsUsd={result.monthlySavingsUsd} />
          ) : null}
        </div>
      ) : null}

      <div className="mt-6">
        <LeadForm
          key={leadFormKey}
          workload={workload}
          leadMode={result.flags.leadMode}
        />
      </div>

      <div className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
              Line-by-line plan
            </p>
            <h3 className="mt-1.5 font-display text-3xl font-medium leading-none tracking-[-0.035em] sm:text-4xl">
              Every workload line, trimmed.
            </h3>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            Each line shows the current cost, the recommended change, the
            monthly saving, and the three best qualifying alternatives.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {result.lines.map((line) => (
            <LineBreakdown
              key={`${line.lineIndex}-${line.currentModelId}-${line.selectedModelId}`}
              line={line}
            />
          ))}
        </div>
      </div>

      <LeverChart
        levers={result.levers}
        leverOrder={result.leverOrder}
        assumptions={result.assumptions}
      />

      <p className="mt-4 text-xs leading-relaxed text-muted">
        Prices are public list prices checked 15 December 2026. Levers follow
        the fixed order above, and caching is left off when it would cost more.
        Estimates exclude taxes, negotiated discounts other than
        Meterline&apos;s assumed 20%, and volume discounts. This is not a quote.
      </p>
    </section>
  );
}
