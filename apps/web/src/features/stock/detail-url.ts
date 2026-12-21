import type { Period } from "@sarwatch/protocol";
import { PERIODS } from "@sarwatch/protocol";
import type { ChartType } from "./candle-series";

export const DEFAULT_PERIOD: Period = "1D";
export const DEFAULT_CHART_TYPE: ChartType = "line";
const CHART_TYPES: readonly ChartType[] = ["line", "candles"];

/** The Period named by `?period=`; a missing or invalid value falls back to 1D. */
export function parsePeriod(value: string | null | undefined): Period {
  return PERIODS.find((p) => p === value) ?? DEFAULT_PERIOD;
}

/** The chart type named by `?type=`; a missing or invalid value falls back to the line chart. */
export function parseChartType(value: string | null | undefined): ChartType {
  return CHART_TYPES.find((t) => t === value) ?? DEFAULT_CHART_TYPE;
}

/**
 * The query string for a view: `period` and `type` replace what `current` holds, and a value equal
 * to its default is left out, so the default view has a clean URL. Other params are kept.
 */
export function detailQuery(
  current: URLSearchParams | string,
  view: { period: Period; chartType: ChartType },
): string {
  const params = new URLSearchParams(current);
  if (view.period === DEFAULT_PERIOD) params.delete("period");
  else params.set("period", view.period);
  if (view.chartType === DEFAULT_CHART_TYPE) params.delete("type");
  else params.set("type", view.chartType);
  return params.toString();
}
