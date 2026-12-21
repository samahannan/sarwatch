import type { Period } from "@sarwatch/protocol";
import { TRADING_DAY_MS } from "@sarwatch/protocol";
import {
  formatClock,
  formatDate,
  formatDayMonth,
  formatMonthYear,
  formatWeekday,
} from "@/lib/format";

function ticksFor(min: number, max: number, step: number): number[] {
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const ticks: number[] = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) {
    ticks.push(Number((k * step).toFixed(decimals)));
  }
  return ticks;
}

/**
 * Round-number ticks within [min, max]: steps of 1, 2 or 5 times a power of ten. Takes the
 * largest step that gives four to six ticks, else the one closest to that.
 */
export function niceTicks(min: number, max: number): number[] {
  if (!(max > min)) return [min];
  const start = Math.floor(Math.log10((max - min) / 8));
  let best: number[] = [];
  let bestMiss = Number.POSITIVE_INFINITY;
  for (let e = start; e <= start + 3; e++) {
    for (const m of [1, 2, 5]) {
      const ticks = ticksFor(min, max, m * 10 ** e);
      const miss = Math.max(4 - ticks.length, ticks.length - 6, 0);
      // Later (larger) steps win ties, so the airiest valid axis is chosen.
      if (miss <= bestMiss) {
        best = ticks;
        bestMiss = miss;
      }
    }
  }
  return best;
}

export function tickDecimals(ticks: number[]): number {
  const step = ticks[1] !== undefined && ticks[0] !== undefined ? ticks[1] - ticks[0] : 1;
  return Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
}

export interface YScale {
  domain: [number, number];
  ticks: number[];
  decimals: number;
}

/** Value axis: the data (and Previous Close on 1D) padded by 8%, with round-number ticks. */
export function valueScale(values: number[]): YScale {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) return { domain: [0, 1], ticks: [0, 1], decimals: 0 };
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  if (hi === lo) {
    const pad = Math.abs(lo) * 0.01 || 1;
    lo -= pad;
    hi += pad;
  }
  const pad = (hi - lo) * 0.08;
  const domain: [number, number] = [lo - pad, hi + pad];
  const ticks = niceTicks(...domain);
  return { domain, ticks, decimals: tickDecimals(ticks) };
}

export interface XScale {
  domain: [number, number];
  ticks: number[];
}

/**
 * Time axis. 1D spans the whole Trading Day [00:00, 24:00) UTC containing `anchorTs`, so the
 * line stops at now (ADR-0007). Its ticks are 00:00, 06:00, 12:00 and 18:00: a tick at the day
 * end would read the same as the start. Other Periods span the data, with ticks inset from the edges so
 * the labels are not clipped.
 */
export function timeScale(
  period: Period,
  anchorTs: number,
  dataMin: number,
  dataMax: number,
): XScale {
  if (period === "1D") {
    const start = Math.floor(anchorTs / TRADING_DAY_MS) * TRADING_DAY_MS;
    const hour = TRADING_DAY_MS / 24;
    return {
      domain: [start, start + TRADING_DAY_MS],
      ticks: [0, 6, 12, 18].map((h) => start + h * hour),
    };
  }
  const span = Math.max(dataMax - dataMin, 1);
  return {
    domain: [dataMin, dataMax],
    ticks: [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => Math.round(dataMin + span * f)),
  };
}

/** Axis label for a time tick, per Period. 1D is hours in UTC. */
export function formatTimeTick(ts: number, period: Period): string {
  switch (period) {
    case "1D":
      return formatClock(ts);
    case "1W":
      return formatWeekday(ts);
    case "1M":
      return formatDayMonth(ts);
    default:
      return formatMonthYear(ts);
  }
}

/**
 * Hover pill text after the price, with the zone disclosed: "11:05 AM UTC" on 1D, "Mar 12, 2026,
 * 11:05 AM UTC" on 1W, "Mar 12, 2026" otherwise.
 */
export function formatTooltipTime(ts: number, period: Period): string {
  if (period === "1D") return `${formatClock(ts)} UTC`;
  if (period === "1W") return `${formatDate(ts)}, ${formatClock(ts)} UTC`;
  return formatDate(ts);
}
