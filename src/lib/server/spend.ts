import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/**
 * Budget accounting for the single LLM call.
 *
 * The prompt is capped at 1500 characters plus a short system prompt, and the
 * completion is capped at 1200 tokens. We reserve a deliberately generous
 * input ceiling and the completion cap before calling the LLM. Default budget
 * rates ($30 input / $180 output per 1M tokens) cover the most expensive
 * standard models in our catalog, so actual usage at the configured budget
 * rates can never exceed the reservation.
 */
export const LLM_MAX_INPUT_TOKENS = 8_000;
export const LLM_MAX_OUTPUT_TOKENS = 1_200;

export interface BudgetRates {
  inputUsdPerMTok: number;
  outputUsdPerMTok: number;
}

export interface SpendReservation {
  reserved: boolean;
  spendDate: string | null;
  remainingUsd: number;
}

function roundUpMicro(value: number): number {
  return Math.ceil(value * 1_000_000) / 1_000_000;
}

export function worstCaseRequestCostUsd(rates: BudgetRates): number {
  const cost =
    (LLM_MAX_INPUT_TOKENS * rates.inputUsdPerMTok +
      LLM_MAX_OUTPUT_TOKENS * rates.outputUsdPerMTok) /
    1_000_000;
  return roundUpMicro(cost);
}

/**
 * Actual token cost at the budget rates, bounded by the reservation.
 * Usage above the ceiling is clamped here and again atomically in SQL.
 */
export function actualRequestCostUsd(
  promptTokens: number,
  completionTokens: number,
  rates: BudgetRates,
  reservedUsd: number,
): number {
  if (!Number.isFinite(promptTokens) || !Number.isFinite(completionTokens)) {
    return reservedUsd;
  }
  const inputTokens = Math.min(Math.max(promptTokens, 0), LLM_MAX_INPUT_TOKENS);
  const outputTokens = Math.min(
    Math.max(completionTokens, 0),
    LLM_MAX_OUTPUT_TOKENS,
  );
  const cost =
    (inputTokens * rates.inputUsdPerMTok +
      outputTokens * rates.outputUsdPerMTok) /
    1_000_000;
  return Math.min(roundUpMicro(cost), reservedUsd);
}

const reserveRowSchema = z.object({
  reserved: z.boolean(),
  spend_date: z.string().nullable(),
  remaining_usd: z.union([z.number(), z.string()]),
});

/** Atomically reserve worst-case cost for today (UTC). Never exceeds the cap. */
export async function reserveLlmSpend(
  supabase: SupabaseClient,
  amountUsd: number,
  dailyCapUsd: number,
): Promise<SpendReservation> {
  const { data, error } = await supabase.rpc("reserve_llm_spend", {
    p_amount_usd: amountUsd,
    p_daily_cap_usd: dailyCapUsd,
  });

  if (error) {
    throw new Error("spend_reservation_unavailable");
  }

  const row: unknown = Array.isArray(data) ? data[0] : data;
  const parsed = reserveRowSchema.safeParse(row);
  if (!parsed.success) {
    throw new Error("spend_reservation_bad_response");
  }

  return {
    reserved: parsed.data.reserved,
    spendDate: parsed.data.spend_date,
    remainingUsd: Number(parsed.data.remaining_usd),
  };
}

/**
 * Release the reservation and add actual cost, atomically.
 * SQL clamps actual to the reserved amount so reserved + actual can never
 * exceed the daily cap.
 */
export async function settleLlmSpend(
  supabase: SupabaseClient,
  spendDate: string,
  reservedUsd: number,
  actualUsd: number,
): Promise<void> {
  const { error } = await supabase.rpc("settle_llm_spend", {
    p_spend_date: spendDate,
    p_reserved_usd: reservedUsd,
    p_actual_usd: actualUsd,
  });

  if (error) {
    throw new Error("spend_settlement_unavailable");
  }
}
