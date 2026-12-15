"use client";

import { useId, useState, type FormEvent } from "react";

import { CheckIcon, CopyIcon, LockIcon } from "@/components/icons";
import type { LeadMode, WorkloadLine } from "@/lib/types";

interface LeadApiPayload {
  ok?: boolean;
  error?: string;
  url?: string | null;
  slug?: string | null;
  skipped?: boolean;
  emailSent?: boolean;
}

async function readApiPayload(response: Response): Promise<LeadApiPayload> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null) {
      return data as LeadApiPayload;
    }
  } catch {
    // Non-JSON error body: fall back to the default message.
  }
  return {};
}

const SPEND_BANDS: { value: string; label: string }[] = [
  { value: "under_1k", label: "Under $1,000 / month" },
  { value: "1k_5k", label: "$1,000 – $5,000 / month" },
  { value: "5k_25k", label: "$5,000 – $25,000 / month" },
  { value: "25k_100k", label: "$25,000 – $100,000 / month" },
  { value: "over_100k", label: "Over $100,000 / month" },
  { value: "not_sure", label: "Not sure yet" },
];

export function LeadForm({
  workload,
  leadMode,
}: {
  workload: WorkloadLine[];
  leadMode: LeadMode;
}) {
  const uid = useId();
  const isPriceDrop = leadMode === "price_drop";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [website, setWebsite] = useState("");

  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");

  const headingId = `${uid}-heading`;
  const heading = isPriceDrop
    ? "Tell me when prices drop for my stack"
    : "Email me this report";
  const intro = isPriceDrop
    ? "Your stack is already lean. Leave an email and we will tell you when list prices fall for the models you use, plus send a link to this report."
    : "Get a private link to this report that you can share with your team. Your email and company never appear on the public page.";
  const submitLabel = isPriceDrop
    ? "Watch prices for my stack"
    : "Email me the report link";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;

    setStatus("submitting");
    setError(null);
    setCopied(false);
    setCopyMessage("");

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          website,
          intent: leadMode,
          workload: { lines: workload },
        }),
      });
      const payload = await readApiPayload(response);

      if (response.ok && payload.ok === true) {
        if (payload.skipped === true) {
          setResultUrl(null);
          setEmailSent(false);
        } else if (typeof payload.url === "string" && payload.url.length > 0) {
          setResultUrl(payload.url);
          setEmailSent(payload.emailSent === true);
        } else {
          setResultUrl(null);
          setEmailSent(false);
        }
        setStatus("success");
        return;
      }

      setError(
        typeof payload.error === "string" && payload.error.length > 0
          ? payload.error
          : "We could not save your report. Please try again.",
      );
      setStatus("error");
    } catch {
      setError("Network error. Check your connection and try again.");
      setStatus("error");
    }
  }

  async function copyLink() {
    if (resultUrl === null) return;
    try {
      await navigator.clipboard.writeText(resultUrl);
      setCopied(true);
      setCopyMessage("Link copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyMessage("Could not copy automatically. Select the link and copy it.");
    }
  }

  return (
    <section className="card p-5 sm:p-7" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="pill pill-lime">
          <LockIcon className="h-3.5 w-3.5" />
          Private lead
        </span>
        <span className="pill">
          {isPriceDrop ? "Price-drop alert" : "Report link by email"}
        </span>
        <span className="pill">Optional fields</span>
      </div>

      <h3
        id={headingId}
        className="mt-3 max-w-2xl font-display text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-4xl"
      >
        {heading}
      </h3>
      <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
        {intro}
      </p>

      {status === "success" ? (
        <div className="success-box mt-5">
          <p className="text-base font-extrabold">
            {resultUrl === null ? "Report saved." : "Your report link is ready."}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink/80">
            {resultUrl === null
              ? "Nothing else is needed."
              : emailSent
                ? "We emailed the link to you. You can also copy it or open it below."
                : "The report is saved, but email delivery is not configured here. Copy the link or open it below."}
          </p>

          {resultUrl !== null ? (
            <>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <label htmlFor={`${uid}-result-url`} className="sr-only">
                  Public report link
                </label>
                <input
                  id={`${uid}-result-url`}
                  type="text"
                  readOnly
                  value={resultUrl}
                  className="field-input !bg-white !text-sm"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <div className="flex flex-none gap-2">
                  <button
                    type="button"
                    className="btn btn-primary !min-h-[2.8rem]"
                    onClick={copyLink}
                  >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                    {copied ? "Copied" : "Copy link"}
                  </button>
                  <a
                    href={resultUrl}
                    className="btn btn-outline !min-h-[2.8rem]"
                  >
                    Open report
                  </a>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Public link. It shows models, volumes, task types, levers, and
                savings only. Your email and company never appear on it.
              </p>
              <p className="mt-1 text-xs font-semibold text-[#0b574a]" aria-live="polite">
                {copyMessage}
              </p>
            </>
          ) : null}

          <button
            type="button"
            className="btn btn-quiet mt-3 !min-h-[2.5rem] !px-3 text-sm"
            onClick={() => {
              setStatus("idle");
              setResultUrl(null);
              setEmailSent(false);
              setCopied(false);
              setCopyMessage("");
              setError(null);
            }}
          >
            Use another email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5" aria-describedby={`${uid}-privacy`}>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor={`${uid}-email`} className="field-label">
                Work email
              </label>
              <input
                id={`${uid}-email`}
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="field-input !text-base"
                placeholder="you@company.com"
                disabled={status === "submitting"}
                aria-required="true"
              />
            </div>

            <div>
              <label htmlFor={`${uid}-company`} className="field-label">
                Company <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id={`${uid}-company`}
                type="text"
                name="companyName"
                autoComplete="organization"
                maxLength={120}
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                className="field-input"
                placeholder="Company name"
                disabled={status === "submitting"}
              />
            </div>

            <div>
              <label htmlFor={`${uid}-role`} className="field-label">
                Role <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id={`${uid}-role`}
                type="text"
                name="role"
                autoComplete="organization-title"
                maxLength={120}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="field-input"
                placeholder="e.g. Head of Engineering"
                disabled={status === "submitting"}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor={`${uid}-spend`} className="field-label">
                Current monthly LLM spend{" "}
                <span className="font-normal text-muted">(optional)</span>
              </label>
              <select
                id={`${uid}-spend`}
                name="monthlySpendBand"
                value={monthlySpendBand}
                onChange={(event) => setMonthlySpendBand(event.target.value)}
                className="field-input"
                disabled={status === "submitting"}
              >
                <option value="">Prefer not to say</option>
                {SPEND_BANDS.map((band) => (
                  <option key={band.value} value={band.value}>
                    {band.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Honeypot: real users never see or fill this field. */}
          <div className="hp-field" aria-hidden="true">
            <label htmlFor={`${uid}-website`}>Website</label>
            <input
              id={`${uid}-website`}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>

          {error !== null ? (
            <p className="error-box mt-4" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={status === "submitting"}
            >
              {status === "submitting" ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Saving your report…
                </>
              ) : (
                submitLabel
              )}
            </button>
            <p
              id={`${uid}-privacy`}
              className="flex max-w-md items-start gap-2 text-xs leading-relaxed text-muted"
            >
              <LockIcon className="mt-0.5 h-3.5 w-3.5 flex-none" />
              No spam. We store your email privately, use it to send this
              report or price-drop note, and never show it on the public page.
            </p>
          </div>
        </form>
      )}
    </section>
  );
}
