/** Change against the Previous Close. */
export function getChange(price: number, prevClose: number): number {
  return price - prevClose;
}

export function getChangePercent(price: number, prevClose: number): number {
  return prevClose === 0 ? 0 : (getChange(price, prevClose) / prevClose) * 100;
}

/** Zero change counts as up. */
export function isUp(change: number): boolean {
  return change >= 0;
}
