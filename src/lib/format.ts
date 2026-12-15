const usdFormatters = new Map<number, Intl.NumberFormat>();

function usdFormatter(fractionDigits: number): Intl.NumberFormat {
  let formatter = usdFormatters.get(fractionDigits);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    usdFormatters.set(fractionDigits, formatter);
  }
  return formatter;
}

/**
 * Format USD. Whole dollars for values of $100 or more unless cents are
 * requested; cents for smaller values so tiny line items stay readable.
 */
export function formatUsd(
  value: number,
  options: { cents?: boolean } = {},
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const useCents = options.cents ?? Math.abs(safe) < 100;
  return usdFormatter(useCents ? 2 : 0).format(safe);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${(safe * 100).toFixed(fractionDigits)}%`;
}

export function formatInteger(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(safe);
}

export function formatCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(safe);
}
