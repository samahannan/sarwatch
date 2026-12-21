"use client";

import type { Period } from "@sarwatch/protocol";
import { usePathname, useSearchParams } from "next/navigation";
import type { ChartType } from "./candle-series";
import { detailQuery, parseChartType, parsePeriod } from "./detail-url";
import { StockDetail } from "./stock-detail";

/**
 * `/markets/[symbol]` body: the Period and chart type live in the URL (`?period=1W&type=candles`),
 * so a reload or a shared link keeps the view. Written with `replaceState`, like the `/markets` sort
 * and tab: Next syncs it into `useSearchParams` and makes no server request. Defaults are left out
 * of the URL and invalid values fall back to them. The split-view pane keeps these local instead
 * (its URL already carries `symbol`).
 */
export function StockPageDetail({ symbol, name }: { symbol: string; name: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const period = parsePeriod(searchParams.get("period"));
  const chartType = parseChartType(searchParams.get("type"));

  const write = (next: { period: Period; chartType: ChartType }) => {
    const qs = detailQuery(searchParams, next);
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <StockDetail
      symbol={symbol}
      name={name}
      view={{
        period,
        chartType,
        onPeriodChange: (next) => write({ period: next, chartType }),
        onChartTypeChange: (next) => write({ period, chartType: next }),
      }}
    />
  );
}
