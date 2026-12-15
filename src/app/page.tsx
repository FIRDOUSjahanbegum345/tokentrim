import { Calculator } from "@/components/calculator";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ScissorsIcon,
  ShieldIcon,
  SparkleIcon,
} from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LEVER_ORDER, MODELS, PROVIDERS } from "@/data/models";
import { runCostEngine } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/format";
import {
  SAMPLE_WORKLOAD_LINES,
  toWorkloadPayload,
} from "@/lib/workload";

const METHOD_STEPS = [
  {
    step: "00",
    title: "Baseline",
    body: "Exact monthly input + output token cost on each current model at public list price. This is the number every saving is measured against.",
  },
  {
    step: "01",
    title: "Model downgrade",
    body: "Move each line to the cheapest model whose documented quality tier meets the requirement. TokenTrim never upgrades a line to a pricier model.",
  },
  {
    step: "02",
    title: "Prompt caching",
    body: "Cache the repeated prefix once, then read it on later requests at the selected model's real cache price. If caching would cost more, it is left off with a reason.",
  },
  {
    step: "03",
    title: "Batch pricing",
    body: "Apply the provider's published batch discount to the batchable share of the post-cache bill only. No published batch discount means $0, not a guess.",
  },
  {
    step: "04",
    title: "Smart routing",
    body: "Route the assumed share of easy, non-batchable requests to the provider's smallest qualifying model: 35% for chat and RAG, 50% for classification and summaries, 20% for code and agents.",
  },
  {
    step: "05",
    title: "Meterline 20%",
    body: "Meterline's assumed flat 20% committed-capacity discount applies last, to the spend that remains after every other lever.",
  },
];

export default function HomePage() {
  const sampleResult = runCostEngine({
    lines: toWorkloadPayload(SAMPLE_WORKLOAD_LINES),
  });
  const receiptLevers = [
    { label: "Model downgrade", value: sampleResult.levers.downgradeUsd },
    { label: "Prompt caching", value: sampleResult.levers.promptCachingUsd },
    { label: "Batch pricing", value: sampleResult.levers.batchUsd },
    { label: "Smart routing", value: sampleResult.levers.routingUsd },
    { label: "Meterline 20%", value: sampleResult.levers.meterlineUsd },
  ].filter((lever) => lever.value > 0.005);

  const stats = [
    { label: "Verified models", value: String(MODELS.length) },
    { label: "Providers", value: String(PROVIDERS.length) },
    { label: "Savings levers", value: String(LEVER_ORDER.length) },
    { label: "Cost to use", value: "$0" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* ---------------------------------------------------------------- */}
        {/* Hero                                                             */}
        {/* ---------------------------------------------------------------- */}
        <section className="hero on-dark text-white">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-12 px-5 pb-16 pt-10 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-10">
            <div className="min-w-0">
              <span className="hero-pill">
                <span className="hero-pill-dot" aria-hidden="true" />
                Free · No login · Deterministic math
              </span>
              <h1 className="hero-title">
                Your LLM bill,{" "}
                <span className="text-lime">trimmed.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                TokenTrim finds the cheapest safe path for every line of your AI
                workload. Five levers, one strict order, and no double counting.
                Describe your stack in plain English, or enter the lines
                yourself. Built for Meterline.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a href="#calculator" className="btn btn-lime">
                  Run a free report
                  <ArrowDownIcon />
                </a>
                <a href="#method" className="btn btn-outline-light">
                  See the method
                </a>
              </div>

              <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div key={stat.label}>
                    <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-white/60">
                      {stat.label}
                    </dt>
                    <dd className="mt-1 text-3xl font-extrabold tracking-[-0.04em] text-lime">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <figure className="relative mx-auto w-full min-w-0 max-w-md lg:justify-self-end">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-lime/25 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -left-8 h-40 w-40 rounded-full bg-[#207f6b]/50 blur-3xl"
              />
              <div className="receipt">
                <div className="flex items-center justify-between gap-3 text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-[#45564f]">
                  <span>TokenTrim receipt</span>
                  <span className="rounded-full bg-[#e8e2d0] px-2 py-0.5 text-[#2d3d37]">
                    Sample stack
                  </span>
                </div>
                <p className="mt-2 font-display text-[1.75rem] font-medium leading-[1.05] tracking-[-0.035em] text-ink">
                  Three lines. Five levers. One order.
                </p>
                <dl className="mt-4 border-t border-dashed border-[#b9b29e] pt-3">
                  <div className="receipt-row">
                    <dt>Current monthly spend</dt>
                    <dd>{formatUsd(sampleResult.currentMonthlyUsd)}</dd>
                  </div>
                  {receiptLevers.map((lever) => (
                    <div key={lever.label} className="receipt-row">
                      <dt>{lever.label}</dt>
                      <dd className="text-moss">
                        −{formatUsd(lever.value)}
                      </dd>
                    </div>
                  ))}
                  <div className="receipt-row mt-2 border-t border-dashed border-[#b9b29e] pt-3 !text-base">
                    <dt className="!font-extrabold !text-ink">
                      Optimized monthly spend
                    </dt>
                    <dd>{formatUsd(sampleResult.optimizedMonthlyUsd)}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex items-end justify-between gap-4 rounded-xl bg-ink px-4 py-3.5 text-white">
                  <span className="max-w-[8rem] text-[0.66rem] font-bold uppercase leading-snug tracking-[0.13em] text-white/65">
                    You keep per year
                  </span>
                  <span className="text-[1.75rem] font-extrabold leading-none tracking-[-0.04em] text-lime">
                    {formatUsd(sampleResult.annualSavingsUsd)}
                  </span>
                </div>
                <p className="mt-3 text-center text-[0.68rem] leading-relaxed text-[#45564f]">
                  Illustrative sample: 120k chats, 400k nightly tickets, 30k
                  agent runs. Computed by the same engine. Not a quote.
                </p>
              </div>
              <figcaption className="mt-6 text-center text-xs text-white/55">
                Sample output from TokenTrim&apos;s deterministic cost engine.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Method                                                           */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="method"
          aria-labelledby="method-heading"
          className="scroll-mt-4 border-b border-line bg-paper"
        >
          <div className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-3xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
                The method
              </p>
              <h2
                id="method-heading"
                className="mt-2 font-display text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-5xl"
              >
                Five levers. One strict order. Zero double counting.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
                TokenTrim is a calculator, not a sales pitch. Every number comes
                from a pure, deterministic engine running on published list
                prices checked 15 December 2026. The AI only turns your plain
                English into editable lines. It never touches cost math, model
                ranking, or recommendations.
              </p>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {METHOD_STEPS.map((step) => (
                <li
                  key={step.step}
                  className="rounded-2xl border border-line bg-cream p-5 sm:p-6"
                >
                  <span className="pill pill-moss tabular-nums">{step.step}</span>
                  <h3 className="mt-3 text-lg font-extrabold tracking-[-0.02em]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-2xl bg-ink p-5 text-white sm:p-6">
                <div className="flex items-center gap-2 text-lime">
                  <ShieldIcon className="h-5 w-5" />
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em]">
                    Why savings are not double-counted
                  </p>
                </div>
                <p className="mt-3 text-base leading-relaxed text-white/80 sm:text-lg">
                  Each lever runs only on what is left after the one before it.
                  The engine asserts{" "}
                  <span className="font-bold text-white">
                    current − (downgrade + caching + batch + routing + Meterline)
                    = optimized
                  </span>{" "}
                  to within 0.000001 USD, and that optimized spend never goes
                  below zero.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-cream p-5 sm:p-6">
                <div className="flex items-center gap-2 text-moss">
                  <ScissorsIcon className="h-5 w-5" />
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em]">
                    What TokenTrim will not do
                  </p>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
                  <li>• It will not invent savings to look impressive.</li>
                  <li>• It will not use an LLM for cost math or ranking.</li>
                  <li>• It will not upgrade a line to a pricier model.</li>
                  <li>• It will not hide an assumption. Every one is shown.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Calculator                                                       */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="calculator"
          aria-labelledby="calculator-heading"
          className="scroll-mt-4"
        >
          <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <p className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
                  <SparkleIcon className="h-4 w-4" />
                  The calculator
                </p>
                <h2
                  id="calculator-heading"
                  className="mt-2 font-display text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-5xl"
                >
                  Start with plain English. Or jump straight to the lines.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
                  Nothing here needs a login, and nothing needs AI. The
                  plain-English box is optional; if it is unavailable or your
                  draft is wrong, the manual form below works on its own. Your
                  lines stay in this browser.
                </p>
              </div>
              <a
                href="#workload-heading"
                className="btn btn-outline hidden sm:inline-flex"
              >
                Skip to the manual form
                <ArrowRightIcon />
              </a>
            </div>

            <div className="mt-9">
              <Calculator />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
