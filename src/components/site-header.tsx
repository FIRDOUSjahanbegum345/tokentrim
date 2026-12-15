import Link from "next/link";

import { Logo } from "@/components/logo";

export function SiteHeader({ mode = "home" }: { mode?: "home" | "report" }) {
  const calculatorHref = mode === "home" ? "#calculator" : "/#calculator";
  const methodHref = mode === "home" ? "#method" : "/#method";
  const ctaHref = mode === "home" ? "#calculator" : "/#calculator";
  const ctaLabel = mode === "home" ? "Run a free report" : "Run your own report";

  return (
    <header className="on-dark relative z-30 bg-forest text-white">
      <div className="mx-auto flex h-[4.75rem] w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo />
        <nav
          aria-label="Primary"
          className="flex items-center gap-1 sm:gap-2"
        >
          <Link
            href={methodHref}
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-white/75 no-underline transition-colors hover:text-lime md:inline-flex"
          >
            Method
          </Link>
          <Link
            href={calculatorHref}
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-white/75 no-underline transition-colors hover:text-lime sm:inline-flex"
          >
            Calculator
          </Link>
          <Link href={ctaHref} className="btn btn-lime ml-1 !min-h-[2.5rem] !px-4 text-sm">
            {ctaLabel}
          </Link>
        </nav>
      </div>
    </header>
  );
}
