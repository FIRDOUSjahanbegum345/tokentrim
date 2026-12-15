import { NextResponse } from "next/server";

import { firstIssueMessage, intakeRequestSchema } from "@/lib/schemas";
import { readServerEnv, isLlmConfigured } from "@/lib/server/env";
import { parseIntakeDraft } from "@/lib/server/intake";
import { callIntakeLlm, LLM_TIMEOUT_MS } from "@/lib/server/llm";
import {
  consumeRateLimit,
  INTAKE_RATE_LIMIT_PER_HOUR,
  RATE_LIMIT_WINDOW_SECONDS,
} from "@/lib/server/rate-limit";
import {
  getClientIp,
  hashClientIp,
  readJsonWithLimit,
  secondsUntilUtcMidnight,
} from "@/lib/server/request";
import {
  actualRequestCostUsd,
  reserveLlmSpend,
  settleLlmSpend,
  worstCaseRequestCostUsd,
} from "@/lib/server/spend";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const MAX_INTAKE_BODY_BYTES = 8 * 1024;

function manualFallback(
  status: number,
  code: string,
  error: string,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { ok: false, fallback: "manual" as const, code, error },
    { status, headers },
  );
}

/**
 * POST /api/intake — plain-English workload intake.
 * This is the only route that calls an LLM. It enforces:
 *   - 1500-character input limit
 *   - persistent per-IP rate limit (10/hour, hashed IP, Supabase)
 *   - persistent daily LLM spend cap (Supabase, worst-case reserve then settle)
 *   - 12-second timeout and strict Zod validation of the JSON reply
 * Every failure returns fallback: "manual" so the calculator keeps working.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Validate the request first so JSON, size, and 1500-character limits are
  // enforced even when storage or the LLM is not configured.
  const body = await readJsonWithLimit(request, MAX_INTAKE_BODY_BYTES);
  if (!body.ok) {
    return manualFallback(
      body.status,
      body.status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      `${body.error} Use the manual form below.`,
    );
  }

  const parsedRequest = intakeRequestSchema.safeParse(body.data);
  if (!parsedRequest.success) {
    return manualFallback(
      400,
      "INVALID_INPUT",
      `${firstIssueMessage(parsedRequest.error)} Use the manual form below.`,
    );
  }

  const env = readServerEnv();
  const supabase = getSupabaseAdmin();

  if (supabase === null) {
    return manualFallback(
      503,
      "INTAKE_UNAVAILABLE",
      "AI intake is unavailable right now. Use the manual form below; it works without AI.",
    );
  }

  // Persistent per-IP rate limit, before spending any LLM budget.
  try {
    const ipHash = hashClientIp(getClientIp(request));
    const limit = await consumeRateLimit(
      supabase,
      `intake:${ipHash}`,
      INTAKE_RATE_LIMIT_PER_HOUR,
      RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return manualFallback(
        429,
        "RATE_LIMITED",
        "Too many plain-English requests from this network. Try again later or use the manual form below.",
        { "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) },
      );
    }
  } catch {
    console.error("[intake] Rate limit store unavailable.");
    return manualFallback(
      503,
      "INTAKE_UNAVAILABLE",
      "AI intake is unavailable right now. Use the manual form below; it works without AI.",
    );
  }

  if (!isLlmConfigured(env)) {
    return manualFallback(
      503,
      "AI_UNAVAILABLE",
      "AI intake is not configured. The manual form below works on its own.",
    );
  }

  const rates = {
    inputUsdPerMTok: env.llmBudgetInputUsdPerMTok,
    outputUsdPerMTok: env.llmBudgetOutputUsdPerMTok,
  };
  const worstCaseUsd = worstCaseRequestCostUsd(rates);

  let reserved: boolean;
  let spendDate: string | null;
  try {
    const reservation = await reserveLlmSpend(
      supabase,
      worstCaseUsd,
      env.dailyLlmSpendCapUsd,
    );
    reserved = reservation.reserved;
    spendDate = reservation.spendDate;
  } catch {
    console.error("[intake] Spend reservation store unavailable.");
    return manualFallback(
      503,
      "INTAKE_UNAVAILABLE",
      "AI intake is unavailable right now. Use the manual form below; it works without AI.",
    );
  }

  if (!reserved || spendDate === null) {
    return manualFallback(
      503,
      "DAILY_CAP_REACHED",
      "The AI intake budget for today is used up. Use the manual form below; it works without AI.",
      { "Retry-After": String(secondsUntilUtcMidnight()) },
    );
  }

  const reservedSpendDate = spendDate;

  // From here on, every exit path settles the reservation in the finally block.
  let actualUsd = worstCaseUsd;
  let draftLines: Awaited<ReturnType<typeof parseIntakeDraft>> | null = null;
  let failureCode = "AI_UNAVAILABLE";
  let failureMessage =
    "The AI intake is unavailable right now. The manual form below works on its own.";

  try {
    const result = await callIntakeLlm({
      text: parsedRequest.data.text,
      env,
      timeoutMs: LLM_TIMEOUT_MS,
    });

    if (!result.ok) {
      // Timeouts, network failures, and unreadable replies may have been
      // billable, so keep the worst-case reservation as actual spend.
      actualUsd = result.billable ? worstCaseUsd : 0;
      failureCode = result.code === "timeout" ? "AI_TIMEOUT" : "AI_UNAVAILABLE";
      failureMessage =
        result.code === "timeout"
          ? "The AI intake timed out. Use the manual form below; it works without AI."
          : "The AI intake is unavailable right now. The manual form below works on its own.";
    } else {
      actualUsd =
        result.promptTokens !== null && result.completionTokens !== null
          ? actualRequestCostUsd(
              result.promptTokens,
              result.completionTokens,
              rates,
              worstCaseUsd,
            )
          : worstCaseUsd;

      const parsedDraft = parseIntakeDraft(result.content);
      if (parsedDraft.success) {
        draftLines = parsedDraft;
      } else {
        failureCode = "INVALID_AI_OUTPUT";
        failureMessage =
          "The AI reply could not be read as a valid workload. Use the manual form below; it works without AI.";
        console.warn(
          `[intake] LLM reply failed validation (${parsedDraft.reason}).`,
        );
      }
    }
  } catch {
    actualUsd = worstCaseUsd;
    failureCode = "AI_UNAVAILABLE";
    failureMessage =
      "The AI intake is unavailable right now. The manual form below works on its own.";
    console.error("[intake] Unexpected intake failure.");
  } finally {
    try {
      await settleLlmSpend(
        supabase,
        reservedSpendDate,
        worstCaseUsd,
        actualUsd,
      );
    } catch {
      // The reservation stays in place, which is conservative. The daily cap
      // still holds because reserved_usd + actual_usd never exceeded the cap.
      console.error("[intake] Failed to settle LLM spend reservation.");
    }
  }

  if (draftLines !== null && draftLines.success) {
    return NextResponse.json(
      { ok: true, lines: draftLines.data.lines },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  return manualFallback(503, failureCode, failureMessage, {
    "Cache-Control": "no-store",
  });
}
