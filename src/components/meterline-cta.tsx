import { formatUsd } from "@/lib/format";

function salesHref(annualSavingsUsd: number): string {
  const subject = "Meterline committed capacity for my LLM stack";
  const body = `Hi Meterline team,\n\nTokenTrim estimates I could save about ${formatUsd(
    annualSavingsUsd,
  )} a year on LLM API spend. I would like to talk about committed-use capacity and the smart routing gateway.\n\nThanks`;
  return `mailto:sales@meterline.example?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
}

export function MeterlineCta({
  monthlySavingsUsd,
  annualSavingsUsd,
}: {
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
}) {
  return (
    <aside className="meterline-cta" aria-labelledby="meterline-cta-heading">
      <div className="flex flex-wrap items-center gap-2">
        <span className="pill !bg-ink !text-white">Meterline committed capacity</span>
        <span className="pill !bg-white/65 !text-ink">Flat 20% off list</span>
      </div>
      <h3
        id="meterline-cta-heading"
        className="mt-3 max-w-2xl font-display text-2xl font-medium leading-[1.05] tracking-[-0.03em] sm:text-4xl"
      >
        Turn {formatUsd(monthlySavingsUsd)} a month into a locked-in rate.
      </h3>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/80 sm:text-base">
        Meterline sells committed-use LLM API capacity at a flat 20% below list
        price and runs the smart routing gateway behind lever 5. Your estimate
        depends on that rate, so lock it in before the next invoice.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href={salesHref(annualSavingsUsd)} className="btn btn-primary">
          Talk to Meterline about capacity
        </a>
        <span className="text-xs font-semibold text-ink/70">
          Assumed 20% discount. Final pricing depends on volume and term.
        </span>
      </div>
    </aside>
  );
}

export function EfficientNotice({ monthlySavingsUsd }: { monthlySavingsUsd: number }) {
  return (
    <aside className="efficient-notice" aria-labelledby="efficient-heading">
      <div className="flex flex-wrap items-center gap-2">
        <span className="pill pill-amber">Already efficient</span>
        <span className="pill !bg-white/60 !text-ink">
          Under $50/month to gain
        </span>
      </div>
      <h3
        id="efficient-heading"
        className="mt-3 font-display text-2xl font-medium leading-[1.05] tracking-[-0.03em] sm:text-3xl"
      >
        No invented savings. Your stack is already lean.
      </h3>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink/80 sm:text-base">
        {monthlySavingsUsd < 0.005
          ? "TokenTrim found no cheaper qualifying setup that keeps your quality bar."
          : `TokenTrim found only ${formatUsd(
              monthlySavingsUsd,
            )} a month in savings.`}{" "}
        That is under $50 a month and close to the floor for this workload. The
        honest move is to keep the setup and wait for list prices to fall, not
        to chase a change that barely moves the bill.
      </p>
    </aside>
  );
}
