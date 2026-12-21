const NUMBER_LOCALE = "en-US";

const price = new Intl.NumberFormat(NUMBER_LOCALE, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const amount = new Intl.NumberFormat(NUMBER_LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const percent = new Intl.NumberFormat(NUMBER_LOCALE, {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$1,234.50" */
export function formatPrice(value: number): string {
  return price.format(value);
}

/** "1.16%" from a value already in percent (1.16, not 0.0116). */
export function formatPercent(value: number): string {
  return percent.format(value / 100);
}

/**
 * "▲ 2.15 (1.16%)". The glyph carries direction, so the figures are unsigned.
 * A zero change counts as up.
 */
export function formatChange(change: number, changePercent: number): string {
  const glyph = change >= 0 ? "▲" : "▼";
  return `${glyph} ${amount.format(Math.abs(change))} (${formatPercent(Math.abs(changePercent))})`;
}

/** Hours and minutes in the user's locale, e.g. "12:54 PM". */
export function formatTime(
  ts: number,
  options: { locale?: string; timeZone?: string } = {},
): string {
  return new Intl.DateTimeFormat(options.locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: options.timeZone,
  }).format(ts);
}
