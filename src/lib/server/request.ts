import "server-only";

import { createHmac } from "node:crypto";

export type BodyReadResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string };

/** Read and parse a JSON request body with a hard byte limit. */
export async function readJsonWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BodyReadResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Request body is too large." };
    }
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Request body could not be read." };
  }

  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { ok: false, status: 413, error: "Request body is too large." };
  }

  try {
    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, status: 400, error: "Request body must be valid JSON." };
  }
}

/** Best-effort client IP from proxy headers set by Vercel. */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded !== null) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "0.0.0.0";
}

/**
 * One-way, keyed hash of the client IP. The raw IP is never stored or logged.
 * The pepper is server-only: IP_HASH_SALT if set, otherwise the service role
 * key (which is present whenever Supabase persistence is configured).
 */
export function hashClientIp(ip: string): string {
  const pepper =
    process.env.IP_HASH_SALT?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "tokentrim-local-development-only";
  return createHmac("sha256", pepper).update(ip).digest("hex").slice(0, 40);
}

/** Seconds until the next UTC midnight, at least 1. */
export function secondsUntilUtcMidnight(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(1, Math.ceil((nextMidnight - now.getTime()) / 1000));
}
