import "server-only";

import type { z } from "zod";

import { intakeDraftSchema, type IntakeDraft } from "@/lib/schemas";

export type IntakeParseResult =
  | { success: true; data: IntakeDraft }
  | { success: false; reason: "json" | "schema"; issues?: z.ZodIssue[] };

/**
 * LLMs sometimes wrap JSON in markdown fences or add a sentence before it.
 * Pull out the outermost object, parse it, then validate strictly with Zod.
 */
export function parseIntakeDraft(content: string): IntakeParseResult {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return { success: false, reason: "json" };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return { success: false, reason: "json" };
  }

  const parsed = intakeDraftSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { success: false, reason: "schema", issues: parsed.error.issues };
  }

  return { success: true, data: parsed.data };
}
