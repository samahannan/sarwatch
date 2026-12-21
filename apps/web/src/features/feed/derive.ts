/** Change against the Previous Close. */
export function getChange(price: number, prevClose: number): number {
  return price - prevClose;
}

export function getChangePercent(price: number, prevClose: number): number {
  return prevClose === 0 ? 0 : (getChange(price, prevClose) / prevClose) * 100;
}

export type Direction = "up" | "down" | "flat";

/** Which way a Change points. Exactly zero is `flat`: neutral, neither up nor down. */
export function getDirection(change: number): Direction {
  return change > 0 ? "up" : change < 0 ? "down" : "flat";
}
