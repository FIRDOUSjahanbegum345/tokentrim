import "server-only";

function optionalEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value !== undefined && value.length > 0 ? value : null;
}

function positiveNumberEnv(name: string, fallback: number): number {
  const raw = optionalEnv(name);
  if (raw === null) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface ServerEnv {
  llmApiKey: string | null;
  llmBaseUrl: string | null;
  llmModel: string | null;
  supabaseUrl: string | null;
  supabaseServiceRoleKey: string | null;
  resendApiKey: string | null;
  resendFromEmail: string | null;
  siteUrl: string | null;
  dailyLlmSpendCapUsd: number;
  llmBudgetInputUsdPerMTok: number;
  llmBudgetOutputUsdPerMTok: number;
}

export function readServerEnv(): ServerEnv {
  return {
    llmApiKey: optionalEnv("LLM_API_KEY"),
    llmBaseUrl: optionalEnv("LLM_BASE_URL"),
    llmModel: optionalEnv("LLM_MODEL"),
    supabaseUrl: optionalEnv("SUPABASE_URL"),
    supabaseServiceRoleKey: optionalEnv("SUPABASE_SERVICE_ROLE_KEY"),
    resendApiKey: optionalEnv("RESEND_API_KEY"),
    resendFromEmail: optionalEnv("RESEND_FROM_EMAIL"),
    siteUrl: optionalEnv("NEXT_PUBLIC_SITE_URL")?.replace(/\/+$/, "") ?? null,
    dailyLlmSpendCapUsd: positiveNumberEnv("DAILY_LLM_SPEND_CAP_USD", 5),
    llmBudgetInputUsdPerMTok: positiveNumberEnv(
      "LLM_BUDGET_INPUT_USD_PER_MTOK",
      30,
    ),
    llmBudgetOutputUsdPerMTok: positiveNumberEnv(
      "LLM_BUDGET_OUTPUT_USD_PER_MTOK",
      180,
    ),
  };
}

export function isLlmConfigured(env: ServerEnv): boolean {
  return (
    env.llmApiKey !== null &&
    env.llmBaseUrl !== null &&
    env.llmModel !== null
  );
}

export function resolveSiteUrl(env: ServerEnv, requestUrl?: string): string {
  if (env.siteUrl !== null) return env.siteUrl;
  if (requestUrl !== undefined) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      // Fall through to the local default.
    }
  }
  return "http://localhost:3000";
}
