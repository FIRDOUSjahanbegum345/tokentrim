import Link from "next/link";

import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="on-dark bg-forest text-white">
      <div className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
        <div className="flex flex-col gap-8 border-b border-white/12 pb-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-white/65">
              A free, deterministic LLM cost optimizer built for Meterline.
              Five levers, one strict order, and no invented savings.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Link href="/#calculator" className="text-white/75 no-underline hover:text-lime">
              Calculator
            </Link>
            <Link href="/#method" className="text-white/75 no-underline hover:text-lime">
              Method
            </Link>
            <a href="#main" className="text-white/75 no-underline hover:text-lime">
              Back to top
            </a>
          </nav>
        </div>
        <div className="flex flex-col gap-3 pt-6 text-xs leading-relaxed text-white/55 md:flex-row md:items-start md:justify-between">
          <p>© 2026 Meterline. TokenTrim is a free estimator, not a quote.</p>
          <p className="max-w-2xl md:text-right">
            Estimates use public list prices checked on 15 December 2026. Prices
            change; savings depend on your traffic and quality bar. Meterline&apos;s
            20% committed-capacity discount is an explicit assumption.
          </p>
        </div>
      </div>
    </footer>
  );
}
