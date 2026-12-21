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

/** "195.00": a figure without the currency symbol, for axis labels and the Prev close label. */
export function formatAmount(value: number): string {
  return amount.format(value);
}

/** Zone used for all chart times: Trading Days are UTC days (ADR-0007). */
export const CHART_TIME_ZONE = "UTC";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "11:05" in 24-hour time. Pass `timeZone: "UTC"` for Trading Day times. */
export function formatClock(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(ts);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pad2(Number(get("hour")))}:${pad2(Number(get("minute")))}`;
}

/** "12 Mar 2026" */
export function formatDate(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(ts);
}

/** "Mon" */
export function formatWeekday(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone }).format(ts);
}

/** "12 Mar" */
export function formatDayMonth(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone }).format(ts);
}

/** "Mar 26": month and two-digit year. */
export function formatMonthYear(ts: number, timeZone: string = CHART_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-GB", {
    month: "short",
    year: "2-digit",
    timeZone,
  }).format(ts);
}
