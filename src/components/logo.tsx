import Link from "next/link";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="40" height="40" rx="11" fill="#c8f560" />
      <rect x="9" y="11" width="22" height="4.6" rx="2.3" fill="#10231d" />
      <rect x="9" y="17.7" width="15.5" height="4.6" rx="2.3" fill="#10231d" />
      <rect x="9" y="24.4" width="9" height="4.6" rx="2.3" fill="#10231d" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 rounded-xl no-underline"
      aria-label="TokenTrim home"
    >
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[1.15rem] font-extrabold tracking-[-0.04em] text-white">
          TokenTrim
        </span>
        <span className="mt-1 text-[0.625rem] font-bold uppercase tracking-[0.18em] text-white/60">
          by Meterline
        </span>
      </span>
    </Link>
  );
}
