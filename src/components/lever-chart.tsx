import {
  ROUTING_SHARES,
  TASK_LABELS,
  TASK_TYPES,
} from "@/data/models";
import { formatPercent, formatUsd } from "@/lib/format";
import type { CostAssumptions, LeverAmounts } from "@/lib/types";

interface LeverRow {
  key: keyof Omit<LeverAmounts, "totalUsd">;
  step: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
}

const LEVER_ROWS: LeverRow[] = [
  {
    key: "downgradeUsd",
    step: "1",
    label: "Model downgrade",
    shortLabel: "Downgrade",
    description:
      "Move each line to the cheapest qualifying model at list price. Never to a pricier model.",
    color: "#0f6b5c",
  },
  {
    key: "promptCachingUsd",
    step: "2",
    label: "Prompt caching",
    shortLabel: "Caching",
    description:
      "Cache the repeated prefix once, then read it on later requests at the selected model's cache price.",
    color: "#2f6f9a",
  },
  {
    key: "batchUsd",
    step: "3",
    label: "Batch pricing",
    shortLabel: "Batch",
    description:
      "Apply the provider's batch discount only to the batchable share of the post-cache bill.",
    color: "#946610",
  },
  {
    key: "routingUsd",
    step: "4",
    label: "Smart routing",
    shortLabel: "Routing",
    description:
      "Send the assumed share of easy, non-batchable requests to the provider's smallest qualifying model.",
    color: "#c24a31",
  },
  {
    key: "meterlineUsd",
    step: "5",
    label: "Meterline 20% committed",
    shortLabel: "Meterline 20%",
    description:
      "Meterline's assumed flat 20% committed-capacity discount, applied to what is left.",
    color: "#6a4c93",
  },
];

export function LeverChart({
  levers,
  leverOrder,
  assumptions,
}: {
  levers: LeverAmounts;
  leverOrder: string[];
  assumptions: CostAssumptions;
}) {
  const total = Math.max(levers.totalUsd, 0);
  const maxValue = Math.max(
    ...LEVER_ROWS.map((row) => Math.max(levers[row.key], 0)),
    0,
  );

  const chartRows = LEVER_ROWS.map((row) => ({
    key: row.key,
    color: row.color,
    label: row.label,
    value: Math.max(levers[row.key], 0),
  })).filter((row) => row.value > 0 && total > 0);

  const segments = chartRows.map((row, index) => {
    const before = chartRows
      .slice(0, index)
      .reduce((sum, previousRow) => sum + previousRow.value, 0);
    return {
      ...row,
      x: (before / total) * 640,
      width: (row.value / total) * 640,
    };
  });

  const chartDescription =
    total > 0
      ? `Total estimated monthly savings ${formatUsd(total)}. ${LEVER_ROWS.map(
          (row) => `${row.label}: ${formatUsd(levers[row.key])}`,
        ).join(". ")}.`
      : "No savings are available to show.";

  return (
    <section className="card mt-8 p-5 sm:p-8" aria-labelledby="lever-chart-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
            Lever breakdown
          </p>
          <h3
            id="lever-chart-heading"
            className="mt-1.5 font-display text-3xl font-medium leading-none tracking-[-0.03em] sm:text-4xl"
          >
            Where the savings come from
          </h3>
        </div>
        <p className="pill pill-lime !px-3 !py-1.5 !text-sm">
          Total {formatUsd(total)}/mo
        </p>
      </div>

      <figure className="mt-6">
        <svg
          viewBox="0 0 640 48"
          className="h-auto w-full"
          role="img"
          aria-labelledby="lever-chart-title lever-chart-desc"
        >
          <title id="lever-chart-title">
            Stacked bar of monthly savings by lever
          </title>
          <desc id="lever-chart-desc">{chartDescription}</desc>
          <defs>
            <clipPath id="tokentrim-lever-bar-clip">
              <rect x="0" y="0" width="640" height="48" rx="14" />
            </clipPath>
          </defs>
          <rect x="0" y="0" width="640" height="48" rx="14" fill="#e9e5d8" />
          <g clipPath="url(#tokentrim-lever-bar-clip)">
            {segments.map((segment) => (
              <rect
                key={segment.key}
                x={segment.x}
                y="0"
                width={Math.max(segment.width, 0.5)}
                height="48"
                fill={segment.color}
              />
            ))}
          </g>
        </svg>
        <figcaption className="mt-2 text-xs leading-relaxed text-muted">
          Bar length is proportional to each lever&apos;s share of total
          estimated monthly savings. The list below has the exact dollars.
        </figcaption>
      </figure>

      <ul className="mt-6 space-y-4">
        {LEVER_ROWS.map((row) => {
          const value = Math.max(levers[row.key], 0);
          const barWidth =
            maxValue > 0 ? Math.max((value / maxValue) * 100, value > 0 ? 2 : 0) : 0;
          const share = total > 0 ? value / total : 0;
          return (
            <li key={row.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="flex items-center gap-2 text-sm font-extrabold sm:text-base">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3 w-3 flex-none rounded-[4px]"
                    style={{ backgroundColor: row.color }}
                  />
                  <span>
                    {row.step}. {row.label}
                  </span>
                </p>
                <p className="text-right text-sm font-extrabold tabular-nums sm:text-base">
                  {formatUsd(value)}
                  <span className="ml-2 text-xs font-semibold text-muted">
                    {formatPercent(share)} of savings
                  </span>
                </p>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-[#e9e5d8]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${barWidth}%`, backgroundColor: row.color }}
                />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                {row.description}
              </p>
              {row.key === "routingUsd" && value <= 0.000001 ? (
                <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
                  Routing is $0 for this workload: either the selected model is
                  already smallest-tier, or no smallest-tier model from the
                  same provider still meets the line&apos;s quality bar.
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <details className="mt-6 rounded-xl border border-line bg-white/70 px-4 py-3">
        <summary className="text-sm font-bold text-ink">
          View chart data as a table
        </summary>
        <div className="table-scroll mt-3 !rounded-lg">
          <table className="data-table">
            <caption className="sr-only">
              Monthly savings contribution by lever
            </caption>
            <thead>
              <tr>
                <th scope="col">Lever</th>
                <th scope="col">Monthly contribution</th>
                <th scope="col">Share of savings</th>
              </tr>
            </thead>
            <tbody>
              {LEVER_ROWS.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="!bg-transparent !px-4 !py-2.5 !text-xs !font-bold !normal-case !tracking-normal !text-ink">
                    {row.step}. {row.label}
                  </th>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    {formatUsd(levers[row.key])}
                  </td>
                  <td className="tabular-nums">
                    {formatPercent(total > 0 ? levers[row.key] / total : 0)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="!bg-[#f7f4ea] !px-4 !py-2.5 !text-xs !font-extrabold !normal-case !tracking-normal !text-ink">
                  Total
                </th>
                <td className="!bg-[#f7f4ea] whitespace-nowrap font-extrabold tabular-nums">
                  {formatUsd(total)}
                </td>
                <td className="!bg-[#f7f4ea] tabular-nums">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </details>

      <div className="mt-8 grid grid-cols-1 gap-7 border-t border-line pt-7 lg:grid-cols-2">
        <div className="min-w-0">
          <h4 className="text-base font-extrabold tracking-[-0.01em]">
            Exact lever order. No dollar is counted twice.
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Each lever runs only on what is left after the one before it. Model
            choice is fixed first; caching uses that selected model&apos;s
            prices; batch discounts only the post-cache bill; routing touches
            only non-batchable traffic; Meterline&apos;s 20% applies last.
          </p>
          <ol className="mt-4 space-y-2.5">
            <li className="flex gap-2.5 text-sm leading-relaxed">
              <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-ink text-[0.7rem] font-extrabold text-white">
                0
              </span>
              <span>
                <strong className="font-bold">Baseline.</strong> Exact monthly
                input + output token cost on each current model at list price.
              </span>
            </li>
            {leverOrder.map((step, index) => (
              <li key={step} className="flex gap-2.5 text-sm leading-relaxed">
                <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#e3f0ec] text-[0.7rem] font-extrabold text-[#0b574a]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            <strong className="font-bold text-ink">Invariant:</strong> current
            monthly spend − total lever savings = optimized monthly spend, to
            within 0.000001 USD.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            <strong className="font-bold text-ink">Cache model:</strong>{" "}
            {assumptions.cacheModel}
          </p>
        </div>

        <div className="min-w-0">
          <h4 className="text-base font-extrabold tracking-[-0.01em]">
            Assumed routing split
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Routing applies only to non-batchable requests, only when the
            selected model is still flagship or mid-tier, and only when a
            smallest-tier model from the same provider still meets your quality
            bar.
          </p>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <caption className="sr-only">
                Assumed share of easy non-batchable requests routed, by task type
              </caption>
              <thead>
                <tr>
                  <th scope="col">Task type</th>
                  <th scope="col">Share of non-batchable requests</th>
                </tr>
              </thead>
              <tbody>
                {TASK_TYPES.map((task) => (
                  <tr key={task}>
                    <th
                      scope="row"
                      className="!bg-transparent !px-4 !py-2.5 !text-sm !font-semibold !normal-case !tracking-normal !text-ink"
                    >
                      {TASK_LABELS[task]}
                    </th>
                    <td className="whitespace-nowrap font-bold tabular-nums">
                      {formatPercent(ROUTING_SHARES[task])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Quality tiers follow a documented rule, not a hidden benchmark:{" "}
            {assumptions.qualityTierMethod}
          </p>
        </div>
      </div>
    </section>
  );
}
