import "server-only";

import { Resend } from "resend";

import type { LeadMode } from "@/lib/types";
import { formatUsd } from "@/lib/format";
import { readServerEnv } from "@/lib/server/env";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface SendReportEmailParams {
  to: string;
  slug: string;
  siteUrl: string;
  intent: LeadMode;
  annualSavingsUsd: number;
}

/**
 * Send the report link with Resend. Missing env vars are safe locally: log a
 * line without PII and skip the send. Resend failures never fail report
 * creation; the link is still returned by the API.
 */
export async function sendReportEmail(
  params: SendReportEmailParams,
): Promise<boolean> {
  const env = readServerEnv();
  if (env.resendApiKey === null || env.resendFromEmail === null) {
    console.info(
      `[email] Resend is not configured; skipped email for report ${params.slug}.`,
    );
    return false;
  }

  const reportUrl = `${params.siteUrl}/r/${params.slug}`;
  const safeUrl = escapeHtml(reportUrl);
  const isPriceDrop = params.intent === "price_drop";
  const savingsText = formatUsd(params.annualSavingsUsd);

  const subject = isPriceDrop
    ? "Price-drop watch is on for your LLM stack"
    : `Your TokenTrim report: ${savingsText} a year in potential LLM savings`;

  const intro = isPriceDrop
    ? "We will email you when list prices drop for the models in your stack. Your current TokenTrim report is saved at the private link below."
    : "Your TokenTrim report is ready. It shows the optimized stack, the lever-by-lever breakdown, and the assumptions behind every dollar.";

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#10231d;max-width:560px;margin:0 auto;padding:24px;">
      <p style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#0f6b5c;margin:0 0 8px;">TokenTrim by Meterline</p>
      <h1 style="font-size:26px;line-height:1.2;margin:0 0 16px;">${isPriceDrop ? "We are watching prices for your stack." : "Your LLM bill has room to trim."}</h1>
      <p style="margin:0 0 16px;">${intro}</p>
      <p style="margin:0 0 24px;">
        <a href="${safeUrl}" style="display:inline-block;background:#10231d;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold;">Open your report</a>
      </p>
      <p style="font-size:13px;color:#55665f;margin:0 0 8px;">Or copy this link into your browser:</p>
      <p style="font-size:13px;word-break:break-all;margin:0 0 24px;"><a href="${safeUrl}" style="color:#0f6b5c;">${safeUrl}</a></p>
      <p style="font-size:12px;color:#55665f;border-top:1px solid #d8d5c8;padding-top:16px;margin:0;">You received this email because you asked for a TokenTrim report. Your email and company are never shown on the public report page. Estimates use list prices checked on 15 December 2026 and assume Meterline's 20% committed-capacity discount.</p>
    </div>`;

  const text = [
    "TokenTrim by Meterline",
    "",
    isPriceDrop
      ? "Price-drop watch is on for your LLM stack."
      : "Your TokenTrim report is ready.",
    intro,
    "",
    `Report link: ${reportUrl}`,
    "",
    "Your email and company are never shown on the public report page.",
    "Estimates use list prices checked on 15 December 2026 and assume Meterline's 20% committed-capacity discount.",
  ].join("\n");

  try {
    const resend = new Resend(env.resendApiKey);
    const { error } = await resend.emails.send({
      from: env.resendFromEmail,
      to: params.to,
      subject,
      html,
      text,
    });
    if (error) {
      console.error(
        `[email] Resend rejected the email for report ${params.slug}.`,
      );
      return false;
    }
    return true;
  } catch {
    console.error(`[email] Resend request failed for report ${params.slug}.`);
    return false;
  }
}
