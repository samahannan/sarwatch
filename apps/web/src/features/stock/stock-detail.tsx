"use client";

import type { Period } from "@sarwatch/protocol";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { ChangeFigure } from "@/components/change-figure";
import { useIsLive, useLivePrice, useQuoteIsStale } from "@/features/feed";
import { formatChange, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChartType } from "./candle-series";
import { ChartTypeToggle } from "./chart-type-toggle";
import { DEFAULT_CHART_TYPE, DEFAULT_PERIOD } from "./detail-url";
import { Fundamentals } from "./fundamentals";
import { PeriodTabs } from "./period-tabs";
import { PriceChart } from "./price-chart";
import { TodayStats } from "./today-stats";
import { TradeActions } from "./trade-actions";
import { type CandlesData, useCandles } from "./use-candles";
import { chartLabel, PERIOD_LABELS, useChartSeries } from "./use-chart-series";

interface StockDetailProps {
  symbol: string;
  name: string;
  /** Split-view pane: 44px price, 280px chart, no trade actions and no Fundamentals. */
  embed?: boolean;
  /**
   * The view is not known yet (the static page's fallback, before the URL is read): the Period tabs
   * and chart-type toggle are fixed-size placeholders and nothing is fetched, so a deep link does
   * not flash the default 1D/Line selection.
   */
  pending?: boolean;
  /**
   * Controls the Period and chart type from outside (the page keeps them in the URL). Without it
   * they are local state, as in the split-view pane.
   */
  view?: {
    period: Period;
    chartType: ChartType;
    onPeriodChange: (period: Period) => void;
    onChartTypeChange: (type: ChartType) => void;
  };
}

const pill = "type-small inline-flex min-h-11 items-center justify-center rounded-lg bg-fill px-5";

/** Price, Change, chart, Period tabs and the Today block for one Stock (handoff 6.1). */
export function StockDetail({
  symbol,
  name,
  embed = false,
  pending = false,
  view,
}: StockDetailProps) {
  const [localChartType, setLocalChartType] = useState<ChartType>(DEFAULT_CHART_TYPE);
  const [localPeriod, setLocalPeriod] = useState<Period>(DEFAULT_PERIOD);
  const chartType = view?.chartType ?? localChartType;
  const period = view?.period ?? localPeriod;
  const setChartType = view?.onChartTypeChange ?? setLocalChartType;
  const setPeriod = view?.onPeriodChange ?? setLocalPeriod;
  const quote = useLivePrice(symbol);
  // Dimmed like a market row: the feed is down, or this price is not being maintained.
  const connected = useIsLive();
  const stale = useQuoteIsStale(symbol);
  const dim = !connected || stale;
  const candles = useCandles(symbol, period, { enabled: !pending });

  // Keep the last Candles that arrived: on error TanStack drops the placeholder data, but the
  // previous chart must stay visible under the message (handoff 6.3).
  const [shown, setShown] = useState<CandlesData | undefined>(candles.data);
  if (candles.data && candles.data !== shown) setShown(candles.data);

  const shownPeriod = shown?.period ?? period;
  const {
    points,
    candles: mergedCandles,
    change,
  } = useChartSeries(shown?.candles, shownPeriod, quote);

  const loading = candles.isFetching && (candles.isPlaceholderData || !candles.isSuccess);
  // Only a load that left the selected Period with no Candles is a failure the user must see. A
  // failed background refetch (1D and 1W poll on an interval) keeps the data it already had, so the
  // chart stays as it is and the next interval or a Period switch retries quietly.
  const failed = candles.isError && !candles.isFetching && shown?.period !== period;
  const sign = change?.sign ?? "flat";

  return (
    <div>
      <div className={cn("mt-6", dim && "opacity-50")}>
        {quote ? (
          <p
            data-testid="price"
            className={cn(
              "type-price leading-[1.1] text-ink",
              embed ? "text-[44px]" : "text-[40px] desk:text-[56px]",
            )}
          >
            {formatPrice(quote.price)}
          </p>
        ) : (
          <div
            aria-hidden="true"
            className={cn("w-48 rounded-lg bg-fill", embed ? "h-12" : "h-11 desk:h-15")}
          />
        )}
        <p data-testid="change-line" className="type-body mt-2 min-h-5">
          {change ? (
            <>
              <ChangeFigure direction={sign}>
                {formatChange(change.change, change.changePercent)}
              </ChangeFigure>{" "}
              <span className="text-mute">{PERIOD_LABELS[shownPeriod]}</span>
            </>
          ) : (
            <span aria-hidden="true" className="inline-block h-4 w-36 rounded-lg bg-fill" />
          )}
        </p>
      </div>

      <div className="relative mt-6">
        {shown ? (
          <div
            className={cn(
              "transition-opacity",
              loading && "opacity-30",
              failed && "opacity-[0.08]",
            )}
          >
            <PriceChart
              series={points}
              previousClose={quote?.prevClose}
              period={shownPeriod}
              changeSign={sign}
              chartType={chartType}
              embed={embed}
              candles={mergedCandles}
              ariaLabel={chartLabel(name, shownPeriod, change, chartType)}
            />
          </div>
        ) : (
          <div
            data-testid="chart-skeleton"
            aria-hidden="true"
            className={cn("rounded-xl bg-fill", embed ? "h-70" : "h-60 desk:h-90")}
          />
        )}
        {/* Always mounted so assistive technology reliably announces the text added while loading. */}
        <div
          role="status"
          className={cn(
            "absolute inset-0 flex items-center justify-center",
            !loading && "pointer-events-none",
          )}
        >
          {loading && (
            <p className={cn(pill, "gap-2")}>
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Loading {period}
            </p>
          )}
        </div>
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
            <div role="alert">
              <p className="type-body font-semibold">Couldn't load the {period} chart</p>
              <p className="type-small mt-1 text-mute">The price above is still live.</p>
            </div>
            <button type="button" onClick={() => void candles.refetch()} className={pill}>
              Try again
            </button>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
        {pending ? (
          <>
            <div
              aria-hidden="true"
              data-testid="controls-skeleton"
              className="h-11 w-55 rounded-lg bg-fill"
            />
            <div aria-hidden="true" className="h-11 w-28 rounded-lg bg-fill" />
          </>
        ) : (
          <>
            <PeriodTabs value={period} onChange={setPeriod} />
            <ChartTypeToggle value={chartType} onChange={setChartType} />
          </>
        )}
      </div>

      {!embed && <TradeActions />}

      <div className="mt-8">
        <TodayStats symbol={symbol} />
      </div>

      {!embed && (
        <div className="mt-8">
          <Fundamentals symbol={symbol} />
        </div>
      )}
    </div>
  );
}
