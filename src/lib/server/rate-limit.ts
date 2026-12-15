import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const INTAKE_RATE_LIMIT_PER_HOUR = 10;
export const REPORT_RATE_LIMIT_PER_HOUR = 20;
export const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

const rateLimitRowSchema = z.object({
  allowed: z.boolean(),
  remaining: z.number().int(),
  retry_after_seconds: z.number().int(),
});

/**
 * Atomically consume one request from a persistent fixed-window bucket.
 * Throws when Supabase is unavailable or returns an unexpected shape, so
 * callers can fail closed.
 */
export async function consumeRateLimit(
  supabase: SupabaseClient,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    throw new Error("rate_limit_unavailable");
  }

  const row: unknown = Array.isArray(data) ? data[0] : data;
  const parsed = rateLimitRowSchema.safeParse(row);
  if (!parsed.success) {
    throw new Error("rate_limit_bad_response");
  }

  return {
    allowed: parsed.data.allowed,
    remaining: parsed.data.remaining,
    retryAfterSeconds: parsed.data.retry_after_seconds,
    limit,
  };
}
