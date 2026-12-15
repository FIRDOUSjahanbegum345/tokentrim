import "server-only";

import { randomBytes } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { costResultSchema, workloadSchema } from "@/lib/schemas";
import type { CostResult, PublicReport, Workload, WorkloadLine } from "@/lib/types";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const REPORT_SELECT_PUBLIC =
  "slug, workload_json, result_json, created_at" as const;

export type PublicReportLookup =
  | { status: "ok"; report: PublicReport }
  | { status: "not_found" }
  | { status: "unavailable" };

const storedRowSchema = z.object({
  slug: z.string(),
  workload_json: z.unknown(),
  result_json: z.unknown(),
  created_at: z.string(),
});

const insertedSlugSchema = z.object({ slug: z.string() });

/** 9 random bytes -> 12 base64url characters (72 bits of entropy). */
export function generateSlug(): string {
  return randomBytes(9).toString("base64url");
}

function publicLine(line: WorkloadLine): WorkloadLine {
  // Explicit whitelist: only workload fields can ever reach the public payload.
  return {
    label: line.label,
    providerId: line.providerId,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  };
}

export function buildPublicReport(params: {
  slug: string;
  createdAt: string;
  workload: Workload;
  result: CostResult;
}): PublicReport {
  return {
    slug: params.slug,
    createdAt: params.createdAt,
    workload: { lines: params.workload.lines.map(publicLine) },
    result: params.result,
  };
}

export interface SaveReportParams {
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  workload: Workload;
  result: CostResult;
}

/**
 * Insert the private lead and the computed report. Email and companyName are
 * written once here and are never included in any public select.
 */
export async function saveReport(
  supabase: SupabaseClient,
  params: SaveReportParams,
): Promise<{ slug: string }> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const slug = generateSlug();
    const { data, error } = await supabase
      .from("reports")
      .insert({
        slug,
        email: params.email,
        company_name: params.companyName ?? null,
        role: params.role ?? null,
        monthly_spend_band: params.monthlySpendBand ?? null,
        workload_json: params.workload,
        result_json: params.result,
      })
      .select("slug")
      .single();

    if (error) {
      if (error.code === "23505") {
        // Slug collision: try a new random slug.
        continue;
      }
      throw new Error("report_insert_failed");
    }

    const parsed = insertedSlugSchema.safeParse(data);
    if (!parsed.success) {
      throw new Error("report_insert_bad_response");
    }
    return { slug: parsed.data.slug };
  }

  throw new Error("report_slug_collision");
}

/**
 * Read a public report by slug. This is the ONLY query used by public pages.
 * It selects slug, workload_json, result_json, and created_at. It never
 * selects or returns email, company_name, role, or monthly_spend_band.
 */
export async function getPublicReportBySlug(
  slug: string,
): Promise<PublicReportLookup> {
  if (!/^[A-Za-z0-9_-]{10,32}$/.test(slug)) {
    return { status: "not_found" };
  }

  const supabase = getSupabaseAdmin();
  if (supabase === null) {
    return { status: "unavailable" };
  }

  let data: unknown;
  let error: unknown;
  try {
    const response = await supabase
      .from("reports")
      .select(REPORT_SELECT_PUBLIC)
      .eq("slug", slug)
      .maybeSingle();
    data = response.data;
    error = response.error;
  } catch {
    return { status: "unavailable" };
  }

  if (error) {
    console.error(`[reports] Public report lookup failed for slug ${slug}.`);
    return { status: "unavailable" };
  }
  if (data === null || data === undefined) {
    return { status: "not_found" };
  }

  const row = storedRowSchema.safeParse(data);
  if (!row.success) {
    console.error(`[reports] Stored row shape was invalid for slug ${slug}.`);
    return { status: "unavailable" };
  }

  const workload = workloadSchema.safeParse(row.data.workload_json);
  const result = costResultSchema.safeParse(row.data.result_json);
  if (!workload.success || !result.success) {
    console.error(`[reports] Stored payload was invalid for slug ${slug}.`);
    return { status: "unavailable" };
  }

  const parsedDate = new Date(row.data.created_at);
  const createdAt = Number.isNaN(parsedDate.getTime())
    ? row.data.created_at
    : parsedDate.toISOString();

  return {
    status: "ok",
    report: buildPublicReport({
      slug: row.data.slug,
      createdAt,
      workload: workload.data,
      result: result.data,
    }),
  };
}
