import { formatPercent, formatUsd } from "@/lib/format";
import type { CostResult } from "@/lib/types";

export function ResultHero({
  result,
  headingId,
  publicView = false,
}: {
  result: CostResult;
  headingId: string;
  publicView?: boolean;
}) {
  let headline: string;
  if (result.flags.isAlreadyEfficient) {
    headline =
      result.monthlySavingsUsd < 0.005
        ? "Your stack is already at the floor."
        : "You're already close to the floor.";
  } else {
    headline = `Keep ${formatUsd(result.annualSavingsUsd)} a year.`;
  }

  return (
    <div className="results-hero on-dark">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-lime">
          {publicView ? "Shared TokenTrim report" : "Your trimmed stack"}
        </p>
        <span className="pill pill-outline">
          Estimate · list prices 15 Dec 2026
        </span>
      </div>

      <h2 id={headingId} tabIndex={-1} className="results-title">
        {headline}
      </h2>

      <dl className="results-metrics">
        <div className="metric">
          <dt>Current monthly spend</dt>
          <dd>{formatUsd(result.currentMonthlyUsd)}</dd>
        </div>
        <div className="metric metric-highlight">
          <dt>Optimized monthly spend</dt>
          <dd>{formatUsd(result.optimizedMonthlyUsd)}</dd>
        </div>
        <div className="metric">
          <dt>Annual savings</dt>
          <dd>{formatUsd(result.annualSavingsUsd)}</dd>
        </div>
      </dl>

      <p className="mt-6 max-w-3xl text-sm leading-relaxed text-white/70">
        Estimated monthly savings:{" "}
        <strong className="font-bold text-white">
          {formatUsd(result.monthlySavingsUsd)}
        </strong>{" "}
        ({formatPercent(result.savingsRate)} of today&apos;s bill). Annual
        savings = monthly savings × 12. This is a deterministic estimate from
        list prices, not a quote.
      </p>
    </div>
  );
}
