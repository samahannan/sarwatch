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

/** "▲ 2.15": the Change value alone, for the desktop row column. A zero change counts as up. */
export function formatChangeAmount(change: number): string {
  return `${change >= 0 ? "▲" : "▼"} ${amount.format(Math.abs(change))}`;
}

/** "+1.16%" or "-0.74%": a signed Change percent. A zero change is "+0.00%". */
export function formatSignedPercent(changePercent: number): string {
  return `${changePercent >= 0 ? "+" : "-"}${formatPercent(Math.abs(changePercent))}`;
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

/** "195.00": a figure without the currency symbol, for axis labels and the Prev close label. */
export function formatAmount(value: number): string {
  return amount.format(value);
}

/** Zone used for all chart times: Trading Days are UTC days (ADR-0007). */
export const CHART_TIME_ZONE = "UTC";

/** "11:05 AM" in the price locale. Pass `timeZone: "UTC"` for Trading Day times. */
export function formatClock(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return formatTime(ts, { locale: NUMBER_LOCALE, timeZone });
}

/** "Mar 12, 2026" */
export function formatDate(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat(NUMBER_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(ts);
}

/** "Mon" */
export function formatWeekday(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat(NUMBER_LOCALE, { weekday: "short", timeZone }).format(ts);
}

/** "Mar 12" */
export function formatDayMonth(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat(NUMBER_LOCALE, {
    day: "numeric",
    month: "short",
    timeZone,
  }).format(ts);
}

/** "Mar 26": month and two-digit year. */
export function formatMonthYear(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat(NUMBER_LOCALE, {
    month: "short",
    year: "2-digit",
    timeZone,
  }).format(ts);
}
