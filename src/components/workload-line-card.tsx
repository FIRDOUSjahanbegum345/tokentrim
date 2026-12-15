"use client";

import type { ReactNode } from "react";

import {
  MODELS_BY_PROVIDER,
  PROVIDERS,
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_LABELS,
  TASK_TYPES,
  TIER_LABELS,
  getModelById,
  type ProviderId,
} from "@/data/models";
import { CopyIcon, TrashIcon } from "@/components/icons";
import type { WorkloadLine } from "@/lib/types";
import {
  MAX_INPUT_TOKENS,
  MAX_LABEL_LENGTH,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  type EditableWorkloadLine,
} from "@/lib/workload";

export function lineFieldId(
  idBase: string,
  uid: string,
  field: string,
): string {
  return `${idBase}-line-${uid}-${field}`;
}

function Field({
  id,
  label,
  inferred,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  inferred: boolean;
  hint?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`${className} ${inferred ? "inferred-field" : ""}`}>
      <label htmlFor={id} className="field-label">
        {label}
        {inferred ? <span className="inferred-badge">Inferred</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function numberFromInput(raw: string): number {
  if (raw.trim() === "") return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

export function WorkloadLineCard({
  line,
  index,
  idBase,
  canRemove,
  onChange,
  onProviderChange,
  onDuplicate,
  onRemove,
}: {
  line: EditableWorkloadLine;
  index: number;
  idBase: string;
  canRemove: boolean;
  onChange: (uid: string, patch: Partial<WorkloadLine>) => void;
  onProviderChange: (uid: string, providerId: ProviderId) => void;
  onDuplicate: (uid: string) => void;
  onRemove: (uid: string) => void;
}) {
  const fieldId = (field: string) => lineFieldId(idBase, line.uid, field);
  const isInferred = (field: string) => line.inferredFields.includes(field);
  const headingId = `${idBase}-line-${line.uid}-heading`;
  const safeName = line.label.trim() || "untitled workload";
  const models = MODELS_BY_PROVIDER[line.providerId];
  const selectedModel = getModelById(line.modelId);
  const prefixPercent = Math.round(line.repeatedPrefixShare * 100);
  const batchPercent = Math.round(line.batchableShare * 100);

  return (
    <article className="line-card" aria-labelledby={headingId}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="pill pill-moss">Line {index + 1}</span>
          <h4
            id={headingId}
            className="min-w-0 truncate text-base font-extrabold tracking-[-0.015em] sm:text-lg"
          >
            {line.label.trim() || "Untitled workload"}
          </h4>
          {line.inferredFields.length > 0 ? (
            <span className="inferred-badge">
              {line.inferredFields.length} inferred
            </span>
          ) : null}
        </div>
        <div className="flex flex-none items-center gap-2">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Duplicate line ${index + 1}: ${safeName}`}
            title="Duplicate line"
            onClick={() => onDuplicate(line.uid)}
          >
            <CopyIcon />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-danger"
            aria-label={`Remove line ${index + 1}: ${safeName}`}
            title={canRemove ? "Remove line" : "At least one line is required"}
            disabled={!canRemove}
            onClick={() => onRemove(line.uid)}
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-12">
        <Field
          id={fieldId("label")}
          label="Line label"
          inferred={isInferred("label")}
          hint="Short name shown in the results."
          className="sm:col-span-2 lg:col-span-6"
        >
          <input
            id={fieldId("label")}
            type="text"
            className="field-input"
            value={line.label}
            maxLength={MAX_LABEL_LENGTH}
            onChange={(event) => onChange(line.uid, { label: event.target.value })}
            placeholder="e.g. Support chat assistant"
            autoComplete="off"
            aria-describedby={`${fieldId("label")}-hint`}
            aria-required="true"
          />
        </Field>

        <Field
          id={fieldId("providerId")}
          label="Provider"
          inferred={isInferred("providerId")}
          className="lg:col-span-3"
        >
          <select
            id={fieldId("providerId")}
            className="field-input"
            value={line.providerId}
            onChange={(event) =>
              onProviderChange(line.uid, event.target.value as ProviderId)
            }
          >
            {PROVIDERS.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("modelId")}
          label="Model"
          inferred={isInferred("modelId")}
          hint={
            selectedModel
              ? `${TIER_LABELS[selectedModel.tier]} · ${selectedModel.summary}`
              : "Choose a model from this provider."
          }
          className="lg:col-span-3"
        >
          <select
            id={fieldId("modelId")}
            className="field-input"
            value={line.modelId}
            onChange={(event) =>
              onChange(line.uid, { modelId: event.target.value })
            }
            aria-describedby={`${fieldId("modelId")}-hint`}
          >
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name} — {TIER_LABELS[model.tier]}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("requestsPerMonth")}
          label="Requests per month"
          inferred={isInferred("requestsPerMonth")}
          hint="Total calls per month for this workload."
          className="lg:col-span-4"
        >
          <input
            id={fieldId("requestsPerMonth")}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_REQUESTS_PER_MONTH}
            step={1}
            className="field-input tabular-nums"
            value={line.requestsPerMonth === 0 ? "" : line.requestsPerMonth}
            onChange={(event) =>
              onChange(line.uid, {
                requestsPerMonth: numberFromInput(event.target.value),
              })
            }
            placeholder="e.g. 40000"
            aria-describedby={`${fieldId("requestsPerMonth")}-hint`}
            aria-required="true"
          />
        </Field>

        <Field
          id={fieldId("avgInputTokens")}
          label="Avg input tokens / request"
          inferred={isInferred("avgInputTokens")}
          hint="Prompt tokens per call, including the system prompt and context."
          className="lg:col-span-4"
        >
          <input
            id={fieldId("avgInputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_INPUT_TOKENS}
            step={1}
            className="field-input tabular-nums"
            value={line.avgInputTokens === 0 ? "" : line.avgInputTokens}
            onChange={(event) =>
              onChange(line.uid, {
                avgInputTokens: numberFromInput(event.target.value),
              })
            }
            placeholder="e.g. 1800"
            aria-describedby={`${fieldId("avgInputTokens")}-hint`}
            aria-required="true"
          />
        </Field>

        <Field
          id={fieldId("avgOutputTokens")}
          label="Avg output tokens / request"
          inferred={isInferred("avgOutputTokens")}
          hint="Completion tokens per call."
          className="lg:col-span-4"
        >
          <input
            id={fieldId("avgOutputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_OUTPUT_TOKENS}
            step={1}
            className="field-input tabular-nums"
            value={line.avgOutputTokens === 0 ? "" : line.avgOutputTokens}
            onChange={(event) =>
              onChange(line.uid, {
                avgOutputTokens: numberFromInput(event.target.value),
              })
            }
            placeholder="e.g. 350"
            aria-describedby={`${fieldId("avgOutputTokens")}-hint`}
            aria-required="true"
          />
        </Field>

        <Field
          id={fieldId("taskType")}
          label="Task type"
          inferred={isInferred("taskType")}
          hint="Drives the routing share and which quality tiers fit."
          className="lg:col-span-6"
        >
          <select
            id={fieldId("taskType")}
            className="field-input"
            value={line.taskType}
            onChange={(event) =>
              onChange(line.uid, {
                taskType: event.target.value as WorkloadLine["taskType"],
              })
            }
            aria-describedby={`${fieldId("taskType")}-hint`}
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_LABELS[task]}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("qualityRequirement")}
          label="Quality requirement"
          inferred={isInferred("qualityRequirement")}
          hint="Frontier means flagship only. Good enough allows flagship or mid-tier. Cheapest that works allows any tier."
          className="lg:col-span-6"
        >
          <select
            id={fieldId("qualityRequirement")}
            className="field-input"
            value={line.qualityRequirement}
            onChange={(event) =>
              onChange(line.uid, {
                qualityRequirement: event.target
                  .value as WorkloadLine["qualityRequirement"],
              })
            }
            aria-describedby={`${fieldId("qualityRequirement")}-hint`}
          >
            {QUALITY_REQUIREMENTS.map((requirement) => (
              <option key={requirement} value={requirement}>
                {QUALITY_LABELS[requirement]}
              </option>
            ))}
          </select>
        </Field>

        <div
          className={`lg:col-span-6 ${
            isInferred("repeatedPrefixShare") ? "inferred-field" : ""
          }`}
        >
          <div className="share-row">
            <label
              htmlFor={fieldId("repeatedPrefixShare")}
              className="field-label !mb-0"
            >
              Repeated prefix share
              {isInferred("repeatedPrefixShare") ? (
                <span className="inferred-badge">Inferred</span>
              ) : null}
            </label>
            <output
              htmlFor={fieldId("repeatedPrefixShare")}
              className="share-value"
            >
              {prefixPercent}%
            </output>
          </div>
          <input
            id={fieldId("repeatedPrefixShare")}
            type="range"
            min={0}
            max={100}
            step={5}
            value={prefixPercent}
            onChange={(event) =>
              onChange(line.uid, {
                repeatedPrefixShare: Number(event.target.value) / 100,
              })
            }
            className="share-range"
            aria-valuetext={`${prefixPercent}%`}
            aria-describedby={`${fieldId("repeatedPrefixShare")}-hint`}
          />
          <p id={`${fieldId("repeatedPrefixShare")}-hint`} className="field-hint">
            Share of input tokens that repeat across requests: a shared system
            prompt, fixed docs, or multi-turn history.
          </p>
        </div>

        <div
          className={`lg:col-span-6 ${
            isInferred("batchableShare") ? "inferred-field" : ""
          }`}
        >
          <div className="share-row">
            <label
              htmlFor={fieldId("batchableShare")}
              className="field-label !mb-0"
            >
              Batchable share
              {isInferred("batchableShare") ? (
                <span className="inferred-badge">Inferred</span>
              ) : null}
            </label>
            <output htmlFor={fieldId("batchableShare")} className="share-value">
              {batchPercent}%
            </output>
          </div>
          <input
            id={fieldId("batchableShare")}
            type="range"
            min={0}
            max={100}
            step={5}
            value={batchPercent}
            onChange={(event) =>
              onChange(line.uid, {
                batchableShare: Number(event.target.value) / 100,
              })
            }
            className="share-range"
            aria-valuetext={`${batchPercent}%`}
            aria-describedby={`${fieldId("batchableShare")}-hint`}
          />
          <p id={`${fieldId("batchableShare")}-hint`} className="field-hint">
            Share of traffic that can wait up to 24 hours for batch pricing.
          </p>
        </div>
      </div>
    </article>
  );
}
