"use client";

import type { Candle, Period } from "@sarwatch/protocol";
import { useId, useMemo, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  ComposedChart,
  ReferenceDot,
  ReferenceLine,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { formatAmount, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatTimeTick, formatTooltipTime, timeScale, valueScale } from "./chart-scale";
import { CandleShape } from "./candle-shape";
import { buildCandleSeries, type CandlePoint, type ChartType, candleCount } from "./candle-series";
import type { SeriesPoint } from "./use-chart-series";

interface PriceChartProps {
  series: SeriesPoint[];
  previousClose: number | undefined;
  period: Period;
  changeSign: "up" | "down";
  /** Defaults to the line chart. */
  chartType?: ChartType;
  /** The Period's Candles, used in candle mode; the live price updates the last one. */
  candles?: readonly Candle[];
  livePrice?: number;
  /** Text alternative for the whole chart; the SVG itself is hidden from assistive technology. */
  ariaLabel: string;
  /** Pixel height override; by default 240px on phone and 360px from 720px. */
  height?: number;
  className?: string;
}

const DESKTOP_QUERY = "(min-width: 720px)";

function subscribeDesktop(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

const AXIS_TICK = { fill: "var(--mute)", fontSize: 12, lineHeight: "16px" } as const;

function TooltipPill({
  active,
  payload,
  period,
}: Partial<TooltipContentProps> & { period: Period }) {
  const point = payload?.[0]?.payload as (SeriesPoint | CandlePoint) | undefined;
  if (!active || !point) return null;
  const text =
    "open" in point
      ? `O ${formatAmount(point.open)} · H ${formatAmount(point.high)} · L ${formatAmount(point.low)} · C ${formatAmount(point.close)}`
      : formatPrice(point.price);
  return (
    <div className="type-micro whitespace-nowrap rounded-full bg-ink px-3 py-1 text-bg">
      {text} · {formatTooltipTime(point.ts, period)}
    </div>
  );
}

/** Chart of a Period's series (handoff 6.2): a line with a gradient, or candlesticks. */
export function PriceChart({
  series,
  previousClose,
  period,
  changeSign,
  chartType = "line",
  candles,
  livePrice,
  ariaLabel,
  height,
  className,
}: PriceChartProps) {
  const desktop = useIsDesktop();
  const gradientId = `fill-${useId().replace(/:/g, "")}`;
  const color = changeSign === "up" ? "var(--up)" : "var(--down)";
  const config = { price: { label: "Price", color } } satisfies ChartConfig;

  const candleMode = chartType === "candles";
  const candlePoints = useMemo(
    () => (candleMode ? buildCandleSeries(candles ?? [], livePrice, candleCount(desktop)) : []),
    [candleMode, candles, livePrice, desktop],
  );

  const showPrevClose = period === "1D" && previousClose !== undefined;
  const { x, y } = useMemo(() => {
    const values = candleMode ? candlePoints.flatMap((c) => c.range) : series.map((p) => p.price);
    if (showPrevClose) values.push(previousClose);
    const dataMin = (candleMode ? candlePoints[0]?.ts : series[0]?.ts) ?? Date.now();
    const dataMax = (candleMode ? candlePoints.at(-1)?.ts : series.at(-1)?.ts) ?? Date.now();
    let from = dataMin;
    let to = dataMax;
    if (candleMode && candlePoints.length > 1) {
      // Half a candle of room each side so the outer candles are not clipped.
      const pad = (dataMax - dataMin) / (candlePoints.length - 1) / 2;
      from -= pad;
      to += pad;
    }
    return { y: valueScale(values), x: timeScale(period, dataMax, from, to) };
  }, [candleMode, candlePoints, series, period, previousClose, showPrevClose]);

  const last = series.at(-1);
  const margin = { top: 8, right: 0, bottom: 0, left: 16 };
  const tooltip = (
    <Tooltip
      trigger="hover"
      content={(props) => <TooltipPill {...props} period={period} />}
      cursor={{ stroke: "var(--line)", strokeWidth: 1, fill: "none" }}
      allowEscapeViewBox={{ x: false, y: false }}
      position={{ y: 0 }}
      isAnimationActive={false}
    />
  );
  const axes = [
    <XAxis
      key="x"
      dataKey="ts"
      type="number"
      scale="time"
      domain={x.domain}
      ticks={x.ticks}
      tickFormatter={(ts: number) => formatTimeTick(ts, period, x.domain[1])}
      tick={AXIS_TICK}
      tickLine={false}
      axisLine={{ stroke: "var(--line)", strokeOpacity: 0.4 }}
      tickMargin={8}
      allowDataOverflow
    />,
    <YAxis
      key="y"
      orientation="right"
      width={desktop ? 56 : 48}
      domain={y.domain}
      ticks={y.ticks}
      tickFormatter={(v: number) => v.toFixed(y.decimals)}
      tick={AXIS_TICK}
      tickLine={false}
      axisLine={false}
      allowDataOverflow
    />,
    showPrevClose && (
      <ReferenceLine
        key="prev"
        y={previousClose}
        stroke="var(--line)"
        strokeDasharray="4 4"
        label={{
          value: `Prev close ${formatAmount(previousClose)}`,
          position: "insideTopRight",
          fill: "var(--mute)",
          fontSize: 12,
        }}
      />
    ),
  ];

  return (
    <div role="img" aria-label={ariaLabel} className={className}>
      <ChartContainer
        aria-hidden="true"
        config={config}
        // pan-y: a vertical swipe still scrolls the page, a horizontal press-and-drag reads the tooltip.
        className={cn("aspect-auto w-full touch-pan-y", height === undefined && "h-60 desk:h-90")}
        style={height === undefined ? undefined : { height }}
      >
        {candleMode ? (
          <ComposedChart data={candlePoints} accessibilityLayer={false} margin={margin}>
            {axes}
            {tooltip}
            <Bar
              dataKey="range"
              shape={<CandleShape />}
              isAnimationActive={false}
              activeBar={false}
            />
          </ComposedChart>
        ) : (
          <AreaChart data={series} accessibilityLayer={false} margin={margin}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-price)" stopOpacity={0.16} />
                <stop offset="100%" stopColor="var(--color-price)" stopOpacity={0} />
              </linearGradient>
            </defs>
            {axes}
            {tooltip}
            <Area
              dataKey="price"
              type="monotone"
              stroke="var(--color-price)"
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{ r: 4, fill: "var(--color-price)", stroke: "var(--bg)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
            {last && (
              <ReferenceDot
                x={last.ts}
                y={last.price}
                r={4}
                fill="var(--color-price)"
                stroke="var(--bg)"
                strokeWidth={2}
                ifOverflow="visible"
              />
            )}
          </AreaChart>
        )}
      </ChartContainer>
      {period === "1D" && <p className="type-micro mt-1 text-mute">Times in UTC</p>}
    </div>
  );
}
