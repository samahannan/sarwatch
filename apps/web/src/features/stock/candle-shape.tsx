import { candleColor, candleGeometry, type CandlePoint } from "./candle-series";

interface CandleShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: CandlePoint;
}

/** Recharts Bar shape: a 1px wick from high to low and a rounded body from open to close. */
export function CandleShape({ x = 0, y = 0, width = 0, height = 0, payload }: CandleShapeProps) {
  if (!payload || ![x, y, width, height].every(Number.isFinite)) return null;
  const color = candleColor(payload);
  const g = candleGeometry({ x, y, width, height }, payload);
  return (
    <g data-testid="candle" data-direction={color === "var(--up)" ? "up" : "down"}>
      <line
        x1={g.wickX}
        x2={g.wickX}
        y1={g.wickTop}
        y2={g.wickBottom}
        stroke={color}
        strokeWidth={1}
      />
      <rect x={g.bodyX} y={g.bodyY} width={g.bodyWidth} height={g.bodyHeight} rx={1} fill={color} />
    </g>
  );
}
