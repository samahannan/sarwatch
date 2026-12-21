export const SPARKLINE_POINTS = 12;

/** Evenly spaced picks from `values`, keeping the first and last; a shorter series is returned as is. */
export function downsample(values: readonly number[], count: number = SPARKLINE_POINTS): number[] {
  if (values.length <= count) return [...values];
  if (count < 2) return values.slice(-count);
  const last = values.length - 1;
  return Array.from({ length: count }, (_, i) => values[Math.round((i * last) / (count - 1))] ?? 0);
}

/** SVG polyline `points` for a series in a width x height box with `pad` inset; "" under two points. */
export function toPolylinePoints(
  values: readonly number[],
  width: number,
  height: number,
  pad = 1,
): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const innerW = width - 2 * pad;
  const innerH = height - 2 * pad;
  return values
    .map((v, i) => {
      const x = pad + (i * innerW) / (values.length - 1);
      const y = span === 0 ? height / 2 : pad + innerH - ((v - min) / span) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
