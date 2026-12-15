import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-5 py-20 text-center sm:px-8 sm:py-28">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-moss">
            404 · Page not found
          </p>
          <h1 className="mt-3 font-display text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-6xl">
            This receipt doesn&apos;t exist.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted">
            The report link may be mistyped, expired, or never created. Run the
            calculator to make a fresh estimate in under a minute. No login
            needed.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/#calculator" className="btn btn-primary">
              Run a free report
            </Link>
            <Link href="/" className="btn btn-outline">
              Back to home
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
