import "server-only";

import { z } from "zod";

import {
  MODELS,
  PROVIDERS,
  QUALITY_LABELS,
  TASK_LABELS,
  TIER_LABELS,
} from "@/data/models";
import { INFERRABLE_FIELDS } from "@/lib/types";
import type { ServerEnv } from "@/lib/server/env";

export const LLM_TIMEOUT_MS = 12_000;
export const LLM_MAX_COMPLETION_TOKENS = 1_200;

export type LlmCallResult =
  | {
      ok: true;
      content: string;
      promptTokens: number | null;
      completionTokens: number | null;
    }
  | {
      ok: false;
      code: "timeout" | "network" | "http_error" | "bad_response";
      /** True when the provider may have processed the request. */
      billable: boolean;
    };

/** Build the system prompt from the live catalog so IDs can never drift. */
export function buildIntakeSystemPrompt(): string {
  const providerLines = PROVIDERS.map(
    (provider) => `- ${provider.id}: ${provider.name} (${provider.note})`,
  ).join("\n");

  const catalogLines = MODELS.map(
    (item) =>
      `- ${item.providerId} / ${item.id} — ${item.name}, ${TIER_LABELS[item.tier]}`,
  ).join("\n");

  const taskLines = Object.entries(TASK_LABELS)
    .map(([key, label]) => `- ${key}: ${label}`)
    .join("\n");

  const qualityLines = Object.entries(QUALITY_LABELS)
    .map(([key, label]) => `- ${key}: ${label}`)
    .join("\n");

  return `You convert a plain-English description of LLM usage into a structured workload draft for TokenTrim.
You do NOT calculate costs, compare prices, rank models, or recommend anything. Only extract and normalize the workload.
Return ONLY one JSON object, with no markdown and no commentary, in exactly this shape:
{"lines":[{"label":string,"providerId":string,"modelId":string,"requestsPerMonth":integer,"avgInputTokens":integer,"avgOutputTokens":integer,"taskType":string,"qualityRequirement":string,"repeatedPrefixShare":number,"batchableShare":number,"inferredFields":string[]}]}

Providers:
${providerLines}

Allowed providerId / modelId pairs (use only these exact IDs):
${catalogLines}

Allowed taskType values:
${taskLines}

Allowed qualityRequirement values:
${qualityLines}

Rules:
1. Make one line per distinct workload the user describes. Do not invent extra workloads. Maximum 12 lines.
2. label: a short 2-6 word title. Use the user's wording when possible.
3. providerId and modelId: choose the closest allowed pair. If the user names no provider or model, use openai / gpt-6.2-sol. Common mappings: "GPT-4-class", "GPT-4o", or generic "GPT" → openai / gpt-6.2-sol; "GPT-5" or "GPT-6 flagship" → openai / gpt-6.3-astra; "mini" or "cheap GPT" → openai / gpt-6-luna; "Claude Opus" or "Claude Fable" → anthropic / claude-fable-5-2; "Claude Sonnet" → anthropic / claude-sonnet-5-5; "Claude Haiku" → anthropic / claude-haiku-5-5; "Gemini Pro" or "Gemini 4 Carbon" → google / gemini-4-carbon; "Gemini Flash" or "Gemini 4 Hydrogen" → google / gemini-4-hydrogen; "Flash-Lite" → google / gemini-3.5-flash-lite; "Mistral Large" → mistral / mistral-large-4-0; "Mistral Small" → mistral / mistral-small-4-0-26-03; "Ministral" → mistral / ministral-3-3b-25-12; "DeepSeek Pro" or "DeepSeek R1" → deepseek / deepseek-v4-pro; "DeepSeek Flash" or "DeepSeek V4" → deepseek / deepseek-flash; "Llama", "Groq", "open-weight", or "gpt-oss 120B" → groq / openai/gpt-oss-120b; "gpt-oss 20B" or "small open-weight" → groq / openai/gpt-oss-20b; "Qwen" → groq / qwen/qwen3.8-27b.
4. requestsPerMonth: a positive integer. Convert "k" (thousands) and "M" (millions). If the user gives daily volume, multiply by 30. If weekly, multiply by 4.33 and round. Mark requestsPerMonth inferred when converted or defaulted. If no volume is given, use 10000 and mark it inferred.
5. avgInputTokens and avgOutputTokens: positive integers per request. "Long system prompt" affects repeatedPrefixShare, not input tokens. If the user gives words, roughly 1 word = 1.33 tokens. If the user gives total tokens only, assume 75% input and 25% output and mark both inferred. If nothing is given, use 1200 input and 300 output and mark both inferred.
6. taskType: closest allowed value. "Support chat", "assistant", "copilot" → chat. "Tagging", "classification", "extraction", "routing", "moderation" → classification_extraction. "Summaries", "reports", "digests" → summarisation. "Code", "coding", "code review", "generation" → code_generation. "RAG", "document Q&A", "search over docs" → rag_qa. "Agent", "multi-step", "tool use", "workflow" → agentic_multistep.
7. qualityRequirement: must_stay_frontier only when the user says quality cannot drop, frontier, highest accuracy, regulated, or high-stakes. good_enough when they describe normal production work or do not say. cheapest_that_works for bulk, routine, nightly, tagging, or when they ask for cheapest.
8. repeatedPrefixShare: number from 0 to 1, the share of input tokens that repeat across requests (shared system prompt, fixed docs, multi-turn history). A "long system prompt" is usually 0.5 to 0.7. "Short prompt" or no reuse is 0. If not stated, use 0. Never exceed 1. Mark it inferred unless the user stated a share.
9. batchableShare: number from 0 to 1, the share of traffic that can wait up to 24 hours. "Nightly job", "batch", "bulk backfill" is usually 1. "Reports" is usually high. Real-time chat, support, or agents are usually 0 unless stated. Mark it inferred unless the user stated a share.
10. inferredFields: list ONLY the fields whose values you inferred, converted, or defaulted. Valid names: ${INFERRABLE_FIELDS.join(", ")}. Do not list a field the user stated clearly. Never include duplicate names. If you guessed or changed any part of a field's value, include that field.
11. Do not add fields outside the schema. Do not wrap the object in markdown. Do not include explanations.`;
}

export function chatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  return `${trimmed}/chat/completions`;
}

const llmResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.union([
            z.string(),
            z.array(
              z.object({
                text: z.string().optional(),
              }),
            ),
          ]),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
    })
    .optional(),
});

function extractText(content: string | Array<{ text?: string }>): string | null {
  if (typeof content === "string") {
    return content.length > 0 ? content : null;
  }
  const text = content
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  return text.length > 0 ? text : null;
}

/**
 * Make the app's single LLM call: an OpenAI-compatible chat completion that
 * must return JSON. Times out after 12 seconds. No cost math happens here.
 */
export async function callIntakeLlm(params: {
  text: string;
  env: ServerEnv;
  timeoutMs?: number;
}): Promise<LlmCallResult> {
  const { text, env } = params;
  const timeoutMs = params.timeoutMs ?? LLM_TIMEOUT_MS;

  if (
    env.llmApiKey === null ||
    env.llmBaseUrl === null ||
    env.llmModel === null
  ) {
    return { ok: false, code: "http_error", billable: false };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(chatCompletionsUrl(env.llmBaseUrl), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.llmApiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: env.llmModel,
        messages: [
          { role: "system", content: buildIntakeSystemPrompt() },
          { role: "user", content: text },
        ],
        temperature: 0,
        max_completion_tokens: LLM_MAX_COMPLETION_TOKENS,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    const aborted =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    return aborted
      ? { ok: false, code: "timeout", billable: true }
      : { ok: false, code: "network", billable: true };
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // Drain the body so the connection can be reused; never log the body.
    await response.text().catch(() => "");
    console.warn(`[intake] LLM request failed with HTTP ${response.status}.`);
    return { ok: false, code: "http_error", billable: false };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, code: "bad_response", billable: true };
  }

  const parsed = llmResponseSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, code: "bad_response", billable: true };
  }

  const firstChoice = parsed.data.choices[0];
  const content = firstChoice ? extractText(firstChoice.message.content) : null;
  if (content === null) {
    return { ok: false, code: "bad_response", billable: true };
  }

  return {
    ok: true,
    content,
    promptTokens: parsed.data.usage?.prompt_tokens ?? null,
    completionTokens: parsed.data.usage?.completion_tokens ?? null,
  };
}

