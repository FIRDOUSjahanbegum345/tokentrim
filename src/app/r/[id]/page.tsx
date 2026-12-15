import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ReportView } from "@/components/report-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatUsd } from "@/lib/format";
import { getPublicReportBySlug } from "@/lib/server/reports";

export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const lookup = await getPublicReportBySlug(id);

  if (lookup.status !== "ok") {
    return {
      title:
        lookup.status === "not_found"
          ? "Report not found"
          : "Report temporarily unavailable",
      description:
        lookup.status === "not_found"
          ? "This TokenTrim report link does not exist. Run the free calculator to create a new one."
          : "This TokenTrim report cannot be loaded right now. Run the free calculator to create a fresh estimate.",
      robots: { index: false, follow: true },
    };
  }

  const { report } = lookup;
  const { result, workload } = report;
  const lineCount = workload.lines.length;
  const path = `/r/${report.slug}`;

  const title = result.flags.isAlreadyEfficient
    ? "An already-efficient LLM stack"
    : `Keep ${formatUsd(result.annualSavingsUsd)} a year on LLM spend`;

  const description = result.flags.isAlreadyEfficient
    ? `TokenTrim checked ${lineCount} workload line${
        lineCount === 1 ? "" : "s"
      } and found the stack is already efficient at ${formatUsd(
        result.currentMonthlyUsd,
      )}/mo. No invented savings.`
    : `${formatUsd(result.currentMonthlyUsd)}/mo today becomes ${formatUsd(
        result.optimizedMonthlyUsd,
      )}/mo optimized: an estimated ${formatUsd(
        result.annualSavingsUsd,
      )} a year across ${lineCount} workload line${
        lineCount === 1 ? "" : "s"
      }. Deterministic levers, no double counting.`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "TokenTrim by Meterline",
      url: path,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: { index: false, follow: true },
  };
}

function ReportUnavailable({ slug }: { slug: string }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader mode="report" />
      <main id="main" className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="card p-6 sm:p-9">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
              Report temporarily unavailable
            </p>
            <h1 className="mt-2 font-display text-4xl font-medium leading-[1.02] tracking-[-0.04em] sm:text-5xl">
              We can&apos;t load this report right now.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Report storage is not configured or could not be reached. The link
              <span className="mx-1 rounded bg-[#e9e5d8] px-1.5 py-0.5 font-mono text-sm text-ink">
                /r/{slug}
              </span>
              may work again once storage is back. The calculator does not need
              storage, so you can always create a fresh estimate.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/#calculator" className="btn btn-primary">
                Run a free report
              </Link>
              <Link href="/" className="btn btn-outline">
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const lookup = await getPublicReportBySlug(id);

  if (lookup.status === "not_found") {
    notFound();
  }

  if (lookup.status === "unavailable") {
    return <ReportUnavailable slug={id} />;
  }

  return <ReportView report={lookup.report} />;
}
