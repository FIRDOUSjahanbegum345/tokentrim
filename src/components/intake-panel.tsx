"use client";

import type { FormEvent } from "react";

import { SparkleIcon } from "@/components/icons";

const MAX_INTAKE_CHARS = 1500;

export function IntakePanel({
  text,
  onTextChange,
  onSubmit,
  onSample,
  loading,
}: {
  text: string;
  onTextChange: (value: string) => void;
  onSubmit: () => void;
  onSample: () => void;
  loading: boolean;
}) {
  const count = text.length;
  const canSubmit =
    !loading && count <= MAX_INTAKE_CHARS && text.trim().length >= 10;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) onSubmit();
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="intake-heading"
      aria-busy={loading}
      className="card p-5 sm:p-7"
      noValidate
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="pill pill-lime">
          <SparkleIcon className="h-3.5 w-3.5" />
          One AI call
        </span>
        <span className="pill">Optional</span>
        <span className="pill">Plain English</span>
      </div>

      <h3
        id="intake-heading"
        className="mt-3 max-w-3xl font-display text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-4xl"
      >
        Describe your stack. We&apos;ll draft the lines.
      </h3>
      <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
        Type what you run in a few sentences. The AI only extracts workload
        lines and tells you which fields it inferred. It never calculates
        costs, ranks models, or recommends anything.
      </p>

      <div className="mt-5">
        <label htmlFor="intake-text" className="field-label !text-sm">
          Your workload in plain English
        </label>
        <textarea
          id="intake-text"
          name="intake"
          rows={4}
          maxLength={MAX_INTAKE_CHARS}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          disabled={loading}
          aria-describedby="intake-hint intake-count"
          aria-required="true"
          className="field-input min-h-[7.75rem] resize-y !text-base"
          placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <p id="intake-hint">
            AI unavailable? No problem. The manual form below always works on
            its own.
          </p>
          <p
            id="intake-count"
            className={count >= 1450 ? "font-extrabold text-amber" : "tabular-nums"}
          >
            {count} / {MAX_INTAKE_CHARS} characters
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Reading your stack…
            </>
          ) : (
            <>
              <SparkleIcon />
              Draft my workload
            </>
          )}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={onSample}
          disabled={loading}
        >
          Try a 3-line sample stack
        </button>
        {text.trim().length > 0 && text.trim().length < 10 ? (
          <span className="text-xs font-semibold text-amber">
            Add a little more detail to enable drafting.
          </span>
        ) : null}
      </div>
    </form>
  );
}
