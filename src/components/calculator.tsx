"use client";

import { useEffect, useId, useRef, useState } from "react";

import { MODELS_BY_PROVIDER, type ProviderId } from "@/data/models";
import { PlusIcon, ScissorsIcon } from "@/components/icons";
import { IntakePanel } from "@/components/intake-panel";
import { ResultsPanel } from "@/components/results-panel";
import {
  WorkloadLineCard,
  lineFieldId,
} from "@/components/workload-line-card";
import { runCostEngine } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/format";
import type { CostResult, WorkloadLine } from "@/lib/types";
import {
  DEFAULT_WORKLOAD_LINES,
  MAX_LINES,
  SAMPLE_WORKLOAD_LINES,
  normalizeEditableLines,
  toWorkloadPayload,
  validateEditableWorkload,
  type EditableWorkloadLine,
} from "@/lib/workload";

const STORAGE_KEY = "tokentrim.workload.v1";
const INTAKE_CLIENT_TIMEOUT_MS = 15_000;

let uidCounter = 0;

function createUid(): string {
  uidCounter += 1;
  return `line-${Date.now().toString(36)}-${uidCounter}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function scrollToElement(id: string): void {
  const target = document.getElementById(id);
  if (target === null) return;
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
  target.focus({ preventScroll: true });
}

type IntakeState = "idle" | "loading" | "review" | "fallback";
type ScrollTarget = "results" | "workload" | "review";
type Banner = { message: string } | null;

async function readIntakePayload(
  response: Response,
): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await response.json();
    if (isRecord(data)) return data;
  } catch {
    // Non-JSON body: handled as a fallback by the caller.
  }
  return {};
}

export function Calculator() {
  const idBase = useId();
  const [lines, setLines] = useState<EditableWorkloadLine[]>(() =>
    DEFAULT_WORKLOAD_LINES.map((line) => ({ ...line, inferredFields: [] })),
  );
  const [result, setResult] = useState<CostResult | null>(null);
  const [workloadError, setWorkloadError] = useState<string | null>(null);
  const [intakeText, setIntakeText] = useState("");
  const [intakeState, setIntakeState] = useState<IntakeState>("idle");
  const [needsReview, setNeedsReview] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "unavailable">(
    "idle",
  );
  const pendingScrollRef = useRef<ScrollTarget | null>(null);
  const intakeRequestRef = useRef(0);

  const loading = intakeState === "loading";

  // Restore saved lines once on mount. The state updates are deferred to a
  // timer callback so the first client render matches the server HTML.
  useEffect(() => {
    let restored: EditableWorkloadLine[] | null = null;
    let storageFailed = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        if (isRecord(parsed) && "lines" in parsed) {
          restored = normalizeEditableLines(parsed.lines, "stored", false);
        }
      }
    } catch {
      // Corrupt or unavailable storage: keep the defaults.
      storageFailed = true;
    }

    const handle = window.setTimeout(() => {
      if (restored !== null) setLines(restored);
      setStorageReady(true);
      if (storageFailed) setSaveState("unavailable");
    }, 0);
    return () => window.clearTimeout(handle);
  }, []);

  // Persist on every change after the initial restore. This effect syncs with
  // an external system (localStorage); save status updates are deferred.
  useEffect(() => {
    if (!storageReady) return;
    let nextState: "saved" | "unavailable" = "saved";
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, lines: toWorkloadPayload(lines) }),
      );
    } catch {
      nextState = "unavailable";
    }
    const handle = window.setTimeout(() => {
      setSaveState((previous) =>
        previous === nextState ? previous : nextState,
      );
    }, 0);
    return () => window.clearTimeout(handle);
  }, [lines, storageReady]);

  // Scroll and move focus after results or an AI draft render. Only DOM work
  // happens here; the target is recorded in a ref before state updates.
  useEffect(() => {
    const target = pendingScrollRef.current;
    if (target === null) return;
    if (target === "results" && result === null) return;
    if (target === "review" && !needsReview) return;

    pendingScrollRef.current = null;
    if (target === "review") {
      scrollToElement("review-banner");
    } else if (target === "workload") {
      scrollToElement("workload-heading");
    } else {
      scrollToElement("results-heading");
    }
  }, [result, needsReview, lines]);

  function updateLine(uid: string, patch: Partial<WorkloadLine>) {
    const changedFields = Object.keys(patch);
    setLines((previous) =>
      previous.map((line) =>
        line.uid === uid
          ? {
              ...line,
              ...patch,
              inferredFields: line.inferredFields.filter(
                (field) => !changedFields.includes(field),
              ),
            }
          : line,
      ),
    );
    setResult(null);
    setWorkloadError(null);
  }

  function changeProvider(uid: string, providerId: ProviderId) {
    const models = MODELS_BY_PROVIDER[providerId];
    const firstModel = models[0];
    if (firstModel === undefined) return;
    updateLine(uid, { providerId, modelId: firstModel.id });
  }

  function focusLine(uid: string) {
    window.setTimeout(() => {
      scrollToElement(lineFieldId(idBase, uid, "label"));
    }, 50);
  }

  function addLine() {
    if (lines.length >= MAX_LINES) {
      setWorkloadError(`You can add up to ${MAX_LINES} workload lines.`);
      return;
    }
    const lastLine = lines[lines.length - 1];
    const providerId: ProviderId = lastLine?.providerId ?? "openai";
    const firstModel = MODELS_BY_PROVIDER[providerId][0];
    if (firstModel === undefined) return;

    const uid = createUid();
    const newLine: EditableWorkloadLine = {
      uid,
      label: `Workload ${lines.length + 1}`,
      providerId,
      modelId: firstModel.id,
      requestsPerMonth: 10_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 300,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchableShare: 0,
      inferredFields: [],
    };
    setLines((previous) => [...previous, newLine]);
    setResult(null);
    setWorkloadError(null);
    setNeedsReview(false);
    focusLine(uid);
  }

  function duplicateLine(uid: string) {
    const index = lines.findIndex((line) => line.uid === uid);
    if (index === -1) return;
    if (lines.length >= MAX_LINES) {
      setWorkloadError(`You can add up to ${MAX_LINES} workload lines.`);
      return;
    }
    const source = lines[index];
    if (source === undefined) return;

    const newUid = createUid();
    const copy: EditableWorkloadLine = {
      ...source,
      uid: newUid,
      label: `${source.label.trim() || "Workload"} (copy)`.slice(0, 80),
      inferredFields: [...source.inferredFields],
    };
    setLines((previous) => [
      ...previous.slice(0, index + 1),
      copy,
      ...previous.slice(index + 1),
    ]);
    setResult(null);
    setWorkloadError(null);
    setNeedsReview(false);
    focusLine(newUid);
  }

  function removeLine(uid: string) {
    setLines((previous) =>
      previous.length <= 1 ? previous : previous.filter((line) => line.uid !== uid),
    );
    setResult(null);
    setWorkloadError(null);
  }

  function runCalculation() {
    // Any in-flight AI draft becomes stale once the user runs the math.
    intakeRequestRef.current += 1;

    const problems = validateEditableWorkload(lines);
    if (problems.length > 0) {
      setResult(null);
      setWorkloadError(problems[0] ?? "Check the workload lines.");
      return;
    }

    try {
      const next = runCostEngine({ lines: toWorkloadPayload(lines) });
      setLines((previous) =>
        previous.map((line) => ({ ...line, inferredFields: [] })),
      );
      setResult(next);
      setNeedsReview(false);
      setIntakeState("idle");
      setBanner(null);
      setWorkloadError(null);
      setStatusMessage(
        `Results ready. Estimated annual savings: ${formatUsd(
          next.annualSavingsUsd,
        )}.`,
      );
      pendingScrollRef.current = "results";
    } catch {
      setResult(null);
      setWorkloadError(
        "The workload could not be calculated. Check the values and try again.",
      );
    }
  }

  function loadSample() {
    intakeRequestRef.current += 1;
    const candidate = SAMPLE_WORKLOAD_LINES.map((line) => ({
      ...line,
      inferredFields: [],
    }));
    try {
      const next = runCostEngine({ lines: toWorkloadPayload(candidate) });
      setLines(candidate);
      setResult(next);
      setNeedsReview(false);
      setIntakeState("idle");
      setBanner(null);
      setWorkloadError(null);
      setIntakeText("");
      setStatusMessage(
        `Sample stack loaded and calculated. Estimated annual savings: ${formatUsd(
          next.annualSavingsUsd,
        )}.`,
      );
      pendingScrollRef.current = "results";
    } catch {
      setWorkloadError("The sample could not be calculated. Please try again.");
    }
  }

  async function handleIntakeSubmit() {
    if (loading) return;
    const text = intakeText.trim();
    if (text.length < 10) {
      setBanner({ message: "Add a little more detail before drafting." });
      setIntakeState("fallback");
      return;
    }

    intakeRequestRef.current += 1;
    const requestId = intakeRequestRef.current;

    setIntakeState("loading");
    setNeedsReview(false);
    setBanner(null);
    setStatusMessage("Reading your stack with AI. This usually takes a few seconds.");

    const controller = new AbortController();
    const timer = window.setTimeout(
      () => controller.abort(),
      INTAKE_CLIENT_TIMEOUT_MS,
    );

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      const payload = await readIntakePayload(response);

      if (requestId !== intakeRequestRef.current) return;

      if (response.ok && payload.ok === true) {
        const draft = normalizeEditableLines(payload.lines, "ai", true);
        if (draft !== null) {
          setLines(draft);
          setIntakeState("review");
          setNeedsReview(true);
          setBanner(null);
          setWorkloadError(null);
          setStatusMessage("");
          pendingScrollRef.current = "review";
          return;
        }
      }

      const message =
        typeof payload.error === "string" && payload.error.trim().length > 0
          ? payload.error
          : "AI intake is unavailable right now. The manual form below works on its own.";

      setIntakeState("fallback");
      setBanner({ message });
      setStatusMessage("");
    } catch (error) {
      if (requestId !== intakeRequestRef.current) return;

      const timedOut = error instanceof Error && error.name === "AbortError";
      setIntakeState("fallback");
      setBanner({
        message: timedOut
          ? "AI intake took too long (12-second limit), so it was cancelled. The manual form below works on its own."
          : "AI intake could not be reached. The manual form below works on its own.",
      });
      setStatusMessage("");
    } finally {
      window.clearTimeout(timer);
    }
  }

  const inferredCount = lines.reduce(
    (total, line) => total + line.inferredFields.length,
    0,
  );

  return (
    <>
      <div aria-live="polite" role="status" aria-atomic="true" className="sr-only">
        {statusMessage}
      </div>

      <IntakePanel
        text={intakeText}
        onTextChange={setIntakeText}
        onSubmit={() => {
          void handleIntakeSubmit();
        }}
        onSample={loadSample}
        loading={loading}
      />

      {banner !== null ? (
        <div
          className="amber-box mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <p className="min-w-0">
            <strong className="font-extrabold">Manual mode. </strong>
            {banner.message}
          </p>
          <button
            type="button"
            className="btn btn-outline flex-none !min-h-[2.5rem] !px-3.5 !py-2 text-sm"
            onClick={() => scrollToElement("workload-heading")}
          >
            Go to the manual form
          </button>
        </div>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* Step 2: workload lines                                              */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="workload-heading" className="mt-10 sm:mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
              Step 2 · Review and edit
            </p>
            <h3
              id="workload-heading"
              tabIndex={-1}
              className="mt-1.5 scroll-mt-24 font-display text-3xl font-medium leading-none tracking-[-0.035em] focus:outline-none sm:text-4xl"
            >
              Your workload lines
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">
              {lines.length} of {MAX_LINES} lines
            </span>
            <span
              className={
                saveState === "saved"
                  ? "pill pill-moss"
                  : saveState === "unavailable"
                    ? "pill pill-amber"
                    : "pill"
              }
            >
              {saveState === "unavailable"
                ? "Saving unavailable"
                : "Saved on this device"}
            </span>
          </div>
        </div>

        {needsReview ? (
          <div
            id="review-banner"
            tabIndex={-1}
            role="status"
            className="amber-box mt-5 flex scroll-mt-24 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="min-w-0">
              <strong className="font-extrabold">
                AI draft ready: {inferredCount} inferred field
                {inferredCount === 1 ? "" : "s"} highlighted.
              </strong>{" "}
              Check each highlighted field and edit anything that is wrong. No
              cost has been calculated yet.
            </p>
            <button
              type="button"
              className="btn btn-primary flex-none"
              onClick={runCalculation}
            >
              <ScissorsIcon />
              Looks right — run the numbers
            </button>
          </div>
        ) : null}

        <div className="mt-5 space-y-4">
          {lines.map((line, index) => (
            <WorkloadLineCard
              key={line.uid}
              line={line}
              index={index}
              idBase={idBase}
              canRemove={lines.length > 1}
              onChange={updateLine}
              onProviderChange={changeProvider}
              onDuplicate={duplicateLine}
              onRemove={removeLine}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-outline"
            onClick={addLine}
            disabled={lines.length >= MAX_LINES}
          >
            <PlusIcon />
            Add line
          </button>
          <span className="text-xs leading-relaxed text-muted">
            {lines.length >= MAX_LINES
              ? `Line limit reached (${MAX_LINES}). Remove or merge a line to add another.`
              : "Each line is one workload. Add, duplicate, or remove lines as needed."}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-line bg-cream p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            <strong className="font-bold text-ink">
              Deterministic math only.
            </strong>{" "}
            No AI runs here. The same workload always gives the same answer.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline" onClick={loadSample}>
              Load sample stack
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={runCalculation}
            >
              <ScissorsIcon />
              Run the numbers
            </button>
          </div>
        </div>

        {workloadError !== null ? (
          <p className="error-box mt-4" role="alert">
            {workloadError}
          </p>
        ) : null}
      </section>

      {result !== null ? (
        <ResultsPanel result={result} workload={toWorkloadPayload(lines)} />
      ) : null}
    </>
  );
}
