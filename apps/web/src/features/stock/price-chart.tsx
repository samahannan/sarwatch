"use client";

import type { Period } from "@sarwatch/protocol";
import { useId, useMemo, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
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
import type { SeriesPoint } from "./use-chart-series";

interface PriceChartProps {
  series: SeriesPoint[];
  previousClose: number | undefined;
  period: Period;
  changeSign: "up" | "down";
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
  const point = payload?.[0]?.payload as SeriesPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="type-micro whitespace-nowrap rounded-full bg-ink px-3 py-1 text-bg">
      {formatPrice(point.price)} · {formatTooltipTime(point.ts, period)}
    </div>
  );
}

/** Line chart of a Period's series (handoff 6.2, line mode). Candle mode arrives separately. */
export function PriceChart({
  series,
  previousClose,
  period,
  changeSign,
  ariaLabel,
  height,
  className,
}: PriceChartProps) {
  const desktop = useIsDesktop();
  const gradientId = `fill-${useId().replace(/:/g, "")}`;
  const color = changeSign === "up" ? "var(--up)" : "var(--down)";
  const config = { price: { label: "Price", color } } satisfies ChartConfig;

  const showPrevClose = period === "1D" && previousClose !== undefined;
  const last = series.at(-1);
  const first = series[0];
  const { x, y } = useMemo(() => {
    const values = series.map((p) => p.price);
    if (showPrevClose) values.push(previousClose);
    return {
      y: valueScale(values),
      x: timeScale(period, last?.ts ?? Date.now(), first?.ts ?? Date.now(), last?.ts ?? Date.now()),
    };
  }, [series, period, previousClose, showPrevClose, first?.ts, last?.ts]);

  return (
    <div role="img" aria-label={ariaLabel} className={className}>
      <ChartContainer
        aria-hidden="true"
        config={config}
        className={cn("aspect-auto w-full", height === undefined && "h-60 desk:h-90")}
        style={height === undefined ? undefined : { height }}
      >
        <AreaChart
          data={series}
          accessibilityLayer={false}
          margin={{ top: 8, right: 0, bottom: 0, left: 16 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-price)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--color-price)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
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
          />
          <YAxis
            orientation="right"
            width={desktop ? 56 : 48}
            domain={y.domain}
            ticks={y.ticks}
            tickFormatter={(v: number) => v.toFixed(y.decimals)}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            allowDataOverflow
          />
          {showPrevClose && (
            <ReferenceLine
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
          )}
          <Tooltip
            content={(props) => <TooltipPill {...props} period={period} />}
            cursor={{ stroke: "var(--line)", strokeWidth: 1 }}
            allowEscapeViewBox={{ x: false, y: false }}
            position={{ y: 0 }}
            isAnimationActive={false}
          />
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
      </ChartContainer>
      {period === "1D" && <p className="type-micro mt-1 text-mute">Times in UTC</p>}
    </div>
  );
}
