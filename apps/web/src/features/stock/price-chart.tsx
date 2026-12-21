"use client";

import type { Candle, Period } from "@sarwatch/protocol";
import { PERIOD_CONFIG } from "@sarwatch/protocol";
import { useId, useMemo } from "react";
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
import type { Direction } from "@/features/feed";
import { formatAmount, formatPrice } from "@/lib/format";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { cn } from "@/lib/utils";
import {
  aggregateCandles,
  type CandlePoint,
  type ChartType,
  candleGroupMs,
  toCandlePoints,
} from "./candle-series";
import { CandleShape } from "./candle-shape";
import { formatTimeTick, formatTooltipTime, timeScale, valueScale } from "./chart-scale";
import type { SeriesPoint } from "./use-chart-series";

const CHANGE_COLOR: Record<Direction, string> = {
  up: "var(--up)",
  down: "var(--down)",
  flat: "var(--ink)",
};

interface PriceChartProps {
  series: SeriesPoint[];
  previousClose: number | undefined;
  period: Period;
  changeSign: Direction;
  /** Defaults to the line chart. */
  chartType?: ChartType;
  /** The Period's Candles with the live price applied (`ChartSeries.candles`), used in candle mode. */
  candles?: readonly Candle[];
  /** Text alternative for the whole chart; the SVG itself is hidden from assistive technology. */
  ariaLabel: string;
  /** Pixel height override; by default 240px on phone and 360px from 720px. */
  height?: number;
  /** Split-view pane size: a 280px chart (handoff 6). `height` wins when both are given. */
  embed?: boolean;
  className?: string;
}

export const EMBED_CHART_HEIGHT = 280;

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
    <div className="type-micro whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-bg">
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
  ariaLabel,
  height: heightProp,
  embed = false,
  className,
}: PriceChartProps) {
  const height = heightProp ?? (embed ? EMBED_CHART_HEIGHT : undefined);
  const desktop = useIsDesktop();
  const gradientId = `fill-${useId().replace(/:/g, "")}`;
  // A flat Change is neutral: the chart takes the ink colour, not up or down.
  const color = CHANGE_COLOR[changeSign];
  const config = { price: { label: "Price", color } } satisfies ChartConfig;

  const candleMode = chartType === "candles";
  const groupMs = candleGroupMs(period, desktop);
  const candlePoints = useMemo(
    () =>
      candleMode
        ? toCandlePoints(
            aggregateCandles(candles ?? [], {
              resolutionMs: PERIOD_CONFIG[period].resolution * 60_000,
              groupMs,
            }),
            groupMs,
          )
        : [],
    [candleMode, candles, period, groupMs],
  );

  const showPrevClose = period === "1D" && previousClose !== undefined;
  const { x, y } = useMemo(() => {
    const values = candleMode ? candlePoints.flatMap((c) => c.range) : series.map((p) => p.price);
    if (showPrevClose) values.push(previousClose);
    // Candle mode spans the groups' time spans, so the outer candles are not clipped.
    const firstTs = (candleMode ? candlePoints[0]?.ts : series[0]?.ts) ?? Date.now();
    const lastTs = (candleMode ? candlePoints.at(-1)?.ts : series.at(-1)?.ts) ?? firstTs;
    const dataMax = candleMode ? lastTs + groupMs : lastTs;
    return { y: valueScale(values), x: timeScale(period, lastTs, firstTs, dataMax) };
  }, [candleMode, candlePoints, series, period, previousClose, showPrevClose, groupMs]);

  const last = series.at(-1);
  // Left room for half of the widest first tick label ("12:00 AM") so it is not clipped.
  const margin = { top: 8, right: 0, bottom: 0, left: 28 };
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
      dataKey={candleMode ? "mid" : "ts"}
      type="number"
      scale="time"
      domain={x.domain}
      ticks={x.ticks}
      tickFormatter={(ts: number) => formatTimeTick(ts, period)}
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
    <div className={className}>
      <div role="img" aria-label={ariaLabel}>
        <ChartContainer
          aria-hidden="true"
          config={config}
          // pan-y: a vertical swipe still scrolls the page, a horizontal press-and-drag reads the tooltip.
          // Recharts focuses an internal `tabindex="-1"` layer on click and the browser outlines it.
          // That layer is not keyboard-reachable and the chart is aria-hidden, so the outline goes.
          className={cn(
            "aspect-auto w-full touch-pan-y [&_[tabindex='-1']]:outline-none [&_svg]:outline-none",
            height === undefined && "h-60 desk:h-90",
          )}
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
                activeDot={{
                  r: 4,
                  fill: "var(--ink)",
                  stroke: "var(--bg)",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
              {last && (
                <ReferenceDot
                  data-testid="latest-point"
                  data-latest-price={last.price}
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
      </div>
      {period === "1D" && <p className="type-micro mt-1 text-mute">Times in UTC</p>}
    </div>
  );
}
