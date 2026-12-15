import {
  PROVIDER_BY_ID,
  TASK_LABELS,
  TIER_LABELS,
} from "@/data/models";
import { formatUsd } from "@/lib/format";
import type { LineResult } from "@/lib/types";

function buildLeverChips(line: LineResult) {
  return [
    { label: "Downgrade", value: line.levers.downgradeUsd },
    { label: "Prompt caching", value: line.levers.promptCachingUsd },
    { label: "Batch", value: line.levers.batchUsd },
    { label: "Routing", value: line.levers.routingUsd },
    { label: "Meterline 20%", value: line.levers.meterlineUsd },
  ].filter((item) => item.value > 0.000001);
}

export function LineBreakdown({ line }: { line: LineResult }) {
  const selectedProvider =
    PROVIDER_BY_ID.get(line.selectedProviderId)?.name ?? line.selectedProviderId;
  const currentProvider =
    PROVIDER_BY_ID.get(line.currentProviderId)?.name ?? line.currentProviderId;
  const selectedList = line.options.find(
    (option) => option.modelId === line.selectedModelId,
  )?.monthlyUsd;
  const chips = buildLeverChips(line);

  return (
    <article className="result-line">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="pill pill-moss">Line {line.lineIndex + 1}</span>
          <h3 className="text-lg font-extrabold tracking-[-0.025em] sm:text-xl">
            {line.label}
          </h3>
          <span className="pill">{TASK_LABELS[line.taskType]}</span>
          {line.qualityGap ? (
            <span className="pill pill-amber">Current model below quality bar</span>
          ) : null}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm">
          {line.requestsPerMonth.toLocaleString("en-US")} requests/month ·{" "}
          {line.avgInputTokens.toLocaleString("en-US")} input tokens ·{" "}
          {line.avgOutputTokens.toLocaleString("en-US")} output tokens ·{" "}
          {Math.round(line.repeatedPrefixShare * 100)}% repeated prefix ·{" "}
          {Math.round(line.batchableShare * 100)}% batchable
        </p>
      </header>

      <div className="result-flow mt-5">
        <div>
          <p className="mini-label">Current model</p>
          <p className="text-base font-extrabold tracking-[-0.01em]">
            {line.currentModelName}
          </p>
          <p className="mt-0.5 text-xs text-muted">{currentProvider}</p>
          <p className="mt-1 text-sm text-muted">
            {formatUsd(line.currentMonthlyUsd)}/mo at list price
          </p>
        </div>

        <div className="flow-arrow" aria-hidden="true">
          →
        </div>

        <div>
          <p className="mini-label">Recommended model</p>
          <p className="text-base font-extrabold tracking-[-0.01em]">
            {line.selectedModelName}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {selectedProvider} · {TIER_LABELS[line.selectedTier]}
          </p>
          <p className="mt-1 text-sm text-muted">
            {formatUsd(line.optimizedMonthlyUsd)}/mo after all five levers
            {selectedList !== undefined
              ? ` · ${formatUsd(selectedList)}/mo list`
              : ""}
          </p>
        </div>

        <div>
          <p className="mini-label">You save</p>
          <p className="text-2xl font-extrabold tracking-[-0.035em] text-moss sm:text-3xl">
            {formatUsd(line.monthlySavingsUsd)}
            <span className="text-sm font-semibold tracking-normal text-muted">
              /mo
            </span>
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {formatUsd(line.annualSavingsUsd)}/yr
          </p>
        </div>
      </div>

      <p className="mt-5 rounded-xl bg-[#eef3ef] px-4 py-3 text-sm leading-relaxed text-ink">
        <strong className="font-extrabold">Why: </strong>
        {line.reason}
      </p>

      {chips.length > 0 ? (
        <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Lever dollars on this line">
          {chips.map((chip) => (
            <li key={chip.label} className="lever-chip">
              <span>{chip.label}</span>
              <span className="font-extrabold tabular-nums">
                {formatUsd(chip.value)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {line.routing.applied ? (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          <strong className="font-bold text-ink">Routing split:</strong>{" "}
          {line.routing.reason}
        </p>
      ) : null}

      <div className="mt-6">
        <h4 className="text-sm font-extrabold">
          Top 3 qualifying model options
        </h4>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Monthly list price on this line&apos;s token volumes, before caching,
          batch, routing, or Meterline. Lower is cheaper.
        </p>
        <div
          className="table-scroll mt-3"
          role="region"
          aria-label={`Top qualifying model options for ${line.label}`}
          tabIndex={0}
        >
          <table className="data-table min-w-[640px]">
            <caption className="sr-only">
              Top 3 qualifying model options for {line.label}
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Monthly price</th>
                <th scope="col">Quality tier</th>
                <th scope="col">Trade-off</th>
              </tr>
            </thead>
            <tbody>
              {line.options.map((option) => (
                <tr key={option.modelId}>
                  <td>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">{option.name}</span>
                      {option.isRecommended ? (
                        <span className="pill pill-lime !px-2 !py-0.5 !text-[0.6875rem]">
                          Recommended
                        </span>
                      ) : null}
                      {option.isCurrent ? (
                        <span className="pill pill-moss !px-2 !py-0.5 !text-[0.6875rem]">
                          Current
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {option.providerName}
                    </span>
                  </td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    {formatUsd(option.monthlyUsd)}/mo
                  </td>
                  <td>
                    <span className="pill">{TIER_LABELS[option.tier]}</span>
                  </td>
                  <td className="min-w-[13rem] text-muted">{option.tradeOff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
}
