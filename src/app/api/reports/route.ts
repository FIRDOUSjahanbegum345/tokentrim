import { NextResponse } from "next/server";

import { runCostEngine } from "@/lib/cost-engine";
import { firstIssueMessage, reportRequestSchema } from "@/lib/schemas";
import { resolveSiteUrl, readServerEnv } from "@/lib/server/env";
import { sendReportEmail } from "@/lib/server/email";
import {
  consumeRateLimit,
  RATE_LIMIT_WINDOW_SECONDS,
  REPORT_RATE_LIMIT_PER_HOUR,
} from "@/lib/server/rate-limit";
import {
  getClientIp,
  hashClientIp,
  readJsonWithLimit,
} from "@/lib/server/request";
import { saveReport } from "@/lib/server/reports";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REPORT_BODY_BYTES = 32 * 1024;

/**
 * POST /api/reports — save a lead + report and email the public link.
 * The cost result is always recomputed here from the validated workload;
 * any totals sent by the browser are ignored. Email and company stay private.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Validate the body before touching storage. Payload size, email, strict
  // schema, and the honeypot are enforced on every request.
  const body = await readJsonWithLimit(request, MAX_REPORT_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json(
      { ok: false, error: `${body.error} No report was saved.` },
      { status: body.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = reportRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: firstIssueMessage(parsed.error) },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Honeypot: pretend success, save nothing, send nothing.
  if (parsed.data.website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, skipped: true, slug: null, url: null, emailSent: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = getSupabaseAdmin();
  if (supabase === null) {
    return NextResponse.json(
      {
        ok: false,
        error: "Report storage is not configured yet. Please try again later.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const ipHash = hashClientIp(getClientIp(request));
    const limit = await consumeRateLimit(
      supabase,
      `report:${ipHash}`,
      REPORT_RATE_LIMIT_PER_HOUR,
      RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many report requests from this network. Try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, limit.retryAfterSeconds)),
            "Cache-Control": "no-store",
          },
        },
      );
    }
  } catch {
    console.error("[reports] Rate limit store unavailable.");
    return NextResponse.json(
      { ok: false, error: "Report storage is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Recompute server-side. Client totals are never trusted or stored.
  let result;
  try {
    result = runCostEngine(parsed.data.workload);
  } catch {
    console.error("[reports] Cost engine failed after request validation.");
    return NextResponse.json(
      { ok: false, error: "The workload could not be calculated. No report was saved." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  let slug: string;
  try {
    const saved = await saveReport(supabase, {
      email: parsed.data.email,
      companyName: parsed.data.companyName,
      role: parsed.data.role,
      monthlySpendBand: parsed.data.monthlySpendBand,
      workload: parsed.data.workload,
      result,
    });
    slug = saved.slug;
  } catch {
    console.error("[reports] Failed to save a report.");
    return NextResponse.json(
      { ok: false, error: "The report could not be saved. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  const env = readServerEnv();
  const siteUrl = resolveSiteUrl(env, request.url);

  let emailSent = false;
  try {
    emailSent = await sendReportEmail({
      to: parsed.data.email,
      slug,
      siteUrl,
      intent: parsed.data.intent,
      annualSavingsUsd: result.annualSavingsUsd,
    });
  } catch {
    // Email is best-effort. The saved report and link are still returned.
    console.error(`[reports] Email step failed for report ${slug}.`);
  }

  return NextResponse.json(
    {
      ok: true,
      slug,
      url: `${siteUrl}/r/${slug}`,
      emailSent,
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
