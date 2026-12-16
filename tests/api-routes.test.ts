import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSupabaseAdmin: vi.fn(),
  consumeRateLimit: vi.fn(),
  reserveLlmSpend: vi.fn(),
  settleLlmSpend: vi.fn(),
  saveReport: vi.fn(),
  sendReportEmail: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/server/supabase", () => ({
  getSupabaseAdmin: mocks.getSupabaseAdmin,
}));

vi.mock("@/lib/server/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/server/rate-limit")>(
    "@/lib/server/rate-limit",
  );
  return { ...actual, consumeRateLimit: mocks.consumeRateLimit };
});

vi.mock("@/lib/server/spend", async () => {
  const actual = await vi.importActual<typeof import("@/lib/server/spend")>(
    "@/lib/server/spend",
  );
  return {
    ...actual,
    reserveLlmSpend: mocks.reserveLlmSpend,
    settleLlmSpend: mocks.settleLlmSpend,
  };
});

vi.mock("@/lib/server/reports", () => ({ saveReport: mocks.saveReport }));

vi.mock("@/lib/server/email", () => ({
  sendReportEmail: mocks.sendReportEmail,
}));

import { POST as postIntake } from "@/app/api/intake/route";
import { POST as postReport } from "@/app/api/reports/route";

const ENV_KEYS = ["LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"] as const;
const savedEnv: Record<string, string | undefined> = {};

const validLine = {
  label: "Support chat assistant",
  providerId: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 10_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 300,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.4,
  batchableShare: 0.2,
};

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  mocks.getSupabaseAdmin.mockReturnValue({});
  mocks.consumeRateLimit.mockResolvedValue({
    allowed: true,
    remaining: 9,
    retryAfterSeconds: 0,
    limit: 10,
  });
  mocks.reserveLlmSpend.mockResolvedValue({
    reserved: true,
    spendDate: "2026-12-16",
    remainingUsd: 4.976,
  });
  mocks.settleLlmSpend.mockResolvedValue(undefined);
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("POST /api/intake", () => {
  it("returns 400 with fallback manual on too-short input without touching storage", async () => {
    const response = await postIntake(
      jsonRequest("http://localhost:3000/api/intake", { text: "hi" }),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.fallback).toBe("manual");
    expect(body.code).toBe("INVALID_INPUT");
    expect(mocks.getSupabaseAdmin).not.toHaveBeenCalled();
    expect(mocks.consumeRateLimit).not.toHaveBeenCalled();
    expect(mocks.reserveLlmSpend).not.toHaveBeenCalled();
  });

  it("returns 503 with fallback manual when LLM_API_KEY is missing", async () => {
    const response = await postIntake(
      jsonRequest("http://localhost:3000/api/intake", {
        text: "500 support chats per day with Claude Sonnet, short prompts",
      }),
    );

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.fallback).toBe("manual");
    expect(body.code).toBe("AI_UNAVAILABLE");
    expect(mocks.reserveLlmSpend).not.toHaveBeenCalled();
  });

  it("returns 503 with fallback manual when the daily spend cap is reached and reserves $0.024 per call", async () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_BASE_URL = "https://api.openai.com/v1";
    process.env.LLM_MODEL = "gpt-6-luna";
    mocks.reserveLlmSpend.mockResolvedValue({
      reserved: false,
      spendDate: "2026-12-16",
      remainingUsd: 0.008,
    });

    const response = await postIntake(
      jsonRequest("http://localhost:3000/api/intake", {
        text: "500 support chats per day with Claude Sonnet, short prompts",
      }),
    );

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.fallback).toBe("manual");
    expect(body.code).toBe("DAILY_CAP_REACHED");
    expect(mocks.reserveLlmSpend).toHaveBeenCalledTimes(1);
    const [, amountUsd, dailyCapUsd] = mocks.reserveLlmSpend.mock.calls[0] as [
      unknown,
      number,
      number,
    ];
    expect(amountUsd).toBeCloseTo(0.024, 9);
    expect(dailyCapUsd).toBe(5);
    expect(mocks.settleLlmSpend).not.toHaveBeenCalled();
  });
});

describe("POST /api/reports", () => {
  it("returns 400 when workload is a raw array instead of { lines }", async () => {
    const response = await postReport(
      jsonRequest("http://localhost:3000/api/reports", {
        email: "lead@example.com",
        workload: [validLine],
      }),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(mocks.getSupabaseAdmin).not.toHaveBeenCalled();
    expect(mocks.saveReport).not.toHaveBeenCalled();
  });

  it("returns 200 skipped true and saves nothing when the website honeypot is filled", async () => {
    const response = await postReport(
      jsonRequest("http://localhost:3000/api/reports", {
        email: "lead@example.com",
        website: "https://spam.example",
        workload: { lines: [validLine] },
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      skipped: true,
      slug: null,
      url: null,
      emailSent: false,
    });
    expect(mocks.getSupabaseAdmin).not.toHaveBeenCalled();
    expect(mocks.saveReport).not.toHaveBeenCalled();
    expect(mocks.sendReportEmail).not.toHaveBeenCalled();
  });
});
