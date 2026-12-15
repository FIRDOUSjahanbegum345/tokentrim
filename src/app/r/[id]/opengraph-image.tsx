import { ImageResponse } from "next/og";

import { formatUsd } from "@/lib/format";
import { getPublicReportBySlug } from "@/lib/server/reports";

export const alt =
  "TokenTrim by Meterline — free LLM cost report with estimated annual savings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";

const COLORS = {
  forest: "#0b241d",
  forestLight: "#14392e",
  lime: "#c8f560",
  ink: "#10231d",
  white: "#ffffff",
  whiteSoft: "rgba(255,255,255,0.78)",
  whiteMuted: "rgba(255,255,255,0.58)",
  border: "rgba(255,255,255,0.2)",
};

function BrandMark() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 7,
        width: 64,
        height: 64,
        borderRadius: 18,
        background: COLORS.lime,
        paddingLeft: 16,
      }}
    >
      <div style={{ width: 34, height: 8, borderRadius: 4, background: COLORS.ink }} />
      <div style={{ width: 24, height: 8, borderRadius: 4, background: COLORS.ink }} />
      <div style={{ width: 14, height: 8, borderRadius: 4, background: COLORS.ink }} />
    </div>
  );
}

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lookup = await getPublicReportBySlug(id);
  const report = lookup.status === "ok" ? lookup.report : null;
  const result = report?.result ?? null;

  let kicker = "FREE LLM COST REPORT";
  let headline = "Trim your LLM bill.";
  let subline = "Five levers. One strict order. No invented savings.";

  if (result !== null && report !== null) {
    const lineCount = report.workload.lines.length;
    const lineWord = lineCount === 1 ? "workload line" : "workload lines";
    kicker = result.flags.isAlreadyEfficient
      ? "ALREADY EFFICIENT"
      : "ESTIMATED ANNUAL SAVINGS";
    headline = formatUsd(result.annualSavingsUsd);
    subline = result.flags.isAlreadyEfficient
      ? `Current ${formatUsd(result.currentMonthlyUsd)}/mo. Under $50/mo to gain across ${lineCount} ${lineWord}.`
      : `Current ${formatUsd(result.currentMonthlyUsd)}/mo → optimized ${formatUsd(
          result.optimizedMonthlyUsd,
        )}/mo across ${lineCount} ${lineWord}.`;
  }

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: "58px 64px 52px",
          background: `linear-gradient(135deg, ${COLORS.forest} 0%, ${COLORS.forestLight} 100%)`,
          color: COLORS.white,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <BrandMark />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: 38,
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.05,
                }}
              >
                TokenTrim
              </span>
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  letterSpacing: "0.18em",
                  color: COLORS.whiteMuted,
                  marginTop: 5,
                }}
              >
                BY METERLINE
              </span>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              border: `1px solid ${COLORS.border}`,
              borderRadius: 999,
              padding: "12px 22px",
              fontSize: 20,
              fontWeight: 700,
              color: "#eaf7d2",
            }}
          >
            Free LLM cost report
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
          <span
            style={{
              fontSize: 25,
              fontWeight: 800,
              letterSpacing: "0.14em",
              color: COLORS.lime,
            }}
          >
            {kicker}
          </span>
          <span
            style={{
              fontSize: 128,
              fontWeight: 800,
              letterSpacing: "-0.05em",
              lineHeight: 1.04,
              marginTop: 10,
            }}
          >
            {headline}
          </span>
          <span
            style={{
              fontSize: 29,
              lineHeight: 1.35,
              color: COLORS.whiteSoft,
              marginTop: 16,
              maxWidth: 1040,
            }}
          >
            {subline}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: `1px solid ${COLORS.border}`,
            paddingTop: 22,
            fontSize: 21,
            fontWeight: 600,
            color: COLORS.whiteMuted,
          }}
        >
          <span>Downgrade · Caching · Batch · Routing · Meterline 20%</span>
          <span style={{ color: COLORS.lime }}>List prices checked 15 Dec 2026</span>
        </div>
      </div>
    ),
    size,
  );
}
