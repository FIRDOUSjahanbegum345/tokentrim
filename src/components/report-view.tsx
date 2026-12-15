import Link from "next/link";

import { ArrowRightIcon, LockIcon } from "@/components/icons";
import { LeverChart } from "@/components/lever-chart";
import { LineBreakdown } from "@/components/line-breakdown";
import { EfficientNotice, MeterlineCta } from "@/components/meterline-cta";
import { ResultHero } from "@/components/result-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatUsd } from "@/lib/format";
import type { PublicReport } from "@/lib/types";

function formatCreatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "recently";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Public, shareable report view. Renders only what is in PublicReport:
 * models, volumes, task types, lever breakdown, and savings. No email, no
 * company name, no lead form.
 */
export function ReportView({ report }: { report: PublicReport }) {
  const { result, workload } = report;
  const lineCount = workload.lines.length;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader mode="report" />

      <main id="main" className="flex-1">
        <div className="on-dark bg-forest pb-20 pt-8 text-white sm:pt-10">
          <div className="mx-auto w-full max-w-5xl px-5 sm:px-8">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-lime">
              Public report
            </p>
            <h1 className="mt-2 max-w-3xl font-display text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-5xl">
              An LLM stack, trimmed. No private details.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
              Created {formatCreatedAt(report.createdAt)} · {lineCount} workload
              line{lineCount === 1 ? "" : "s"} · list prices checked 15 December
              2026. This page shows models, volumes, task types, levers, and
              savings only. Email and company never appear here.
            </p>
          </div>
        </div>

        <div className="mx-auto -mt-12 w-full max-w-5xl px-5 pb-16 sm:px-8">
          <ResultHero
            result={result}
            headingId="report-heading"
            publicView
          />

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

          <div className="mt-10">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
              Line-by-line plan
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-medium leading-none tracking-[-0.035em] sm:text-4xl">
              Every workload line, trimmed.
            </h2>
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
            Prices are public list prices checked 15 December 2026. Levers
            follow the fixed order above, and caching is left off when it would
            cost more. Estimates exclude taxes, negotiated discounts other than
            Meterline&apos;s assumed 20%, and volume discounts. This is not a
            quote.
          </p>

          <section
            aria-labelledby="own-report-heading"
            className="mt-10 rounded-2xl bg-ink p-5 text-white sm:p-8"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill pill-lime">
                <LockIcon className="h-3.5 w-3.5" />
                Free · No login
              </span>
              <span className="pill pill-outline">Works without AI</span>
            </div>
            <h2
              id="own-report-heading"
              className="mt-3 max-w-2xl font-display text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-4xl"
            >
              Want numbers like these for your own stack?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
              Enter one line or twelve. Review the model choices, see the exact
              lever order, and get a public link of your own. Current estimated
              spend on this report: {formatUsd(result.currentMonthlyUsd)}/mo.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/#calculator" className="btn btn-lime">
                Run your own report
                <ArrowRightIcon />
              </Link>
              <Link href="/#method" className="btn btn-outline-light">
                See how the math works
              </Link>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
