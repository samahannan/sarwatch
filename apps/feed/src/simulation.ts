import { findStock } from "./market-data.js";

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Matches the 1D Candle resolution (5 minutes). */
const SAMPLE_INTERVAL_MS = 5 * 60_000;
const MAX_CACHED_DAYS = 2000;
/** Octave k varies on a 2^k second lattice; 2^22 s is about 48 days. */
const OCTAVES = 23;
/** Drift is measured from this instant so long-range history stays plausible. */
const DRIFT_ORIGIN_MS = Date.UTC(2025, 0, 1);
const YEAR_MS = 365 * DAY_MS;
const SECONDS_PER_DAY = 86_400;

export function tradingDayStart(tMs: number): number {
  return Math.floor(tMs / DAY_MS) * DAY_MS;
}

function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic 32-bit mix of three integers (murmur3-style finaliser). */
function mix(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h ^ c, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

const uniform = (h: number) => (h + 0.5) / 4294967296;

/** Standard normal from two hash draws (Box-Muller). */
function gaussian(key: number, octave: number, index: number): number {
  const u1 = uniform(mix(key, octave, index * 2));
  const u2 = uniform(mix(key, octave, index * 2 + 1));
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Unrounded price; pure in (seed, symbol, tMs). Throws for a Symbol outside the Market. */
function rawPrice(seed: string, symbol: string, tMs: number): number {
  const stock = findStock(symbol);
  if (!stock) throw new Error(`Unknown symbol ${symbol}`);
  const key = hashString(`${seed}:${symbol}`);
  const sigmaPerSqrtSecond = stock.volatility / Math.sqrt(SECONDS_PER_DAY);
  const seconds = tMs / 1000;
  let logMove = 0;
  for (let k = 0; k < OCTAVES; k++) {
    const period = 2 ** k;
    const pos = seconds / period;
    const i = Math.floor(pos);
    const frac = smooth(pos - i);
    const a = gaussian(key, k, i);
    const b = gaussian(key, k, i + 1);
    logMove += (a + (b - a) * frac) * sigmaPerSqrtSecond * Math.sqrt(period) * 0.6;
  }
  // Per-Symbol annual drift between -8% and +12%.
  const annualDrift = -0.08 + 0.2 * uniform(mix(key, 9999, 0));
  logMove += (annualDrift * (tMs - DRIFT_ORIGIN_MS)) / YEAR_MS;
  return stock.basePrice * Math.exp(logMove);
}

const toCents = (p: number) => Math.round(p * 100) / 100;

/** Price of a Symbol at instant `tMs`, in dollars rounded to the cent. */
export function priceAt(seed: string, symbol: string, tMs: number): number {
  return toCents(rawPrice(seed, symbol, tMs));
}

/** Previous Close: the price at the start of the Trading Day containing `tMs`. */
export function prevClose(seed: string, symbol: string, tMs: number): number {
  return priceAt(seed, symbol, tradingDayStart(tMs));
}

export interface DayStats {
  open: number;
  high: number;
  low: number;
  prevClose: number;
  price: number;
}

/**
 * Derived data: prices sampled every SAMPLE_INTERVAL_MS from the start of a Trading Day, per
 * (seed, Symbol, Trading Day). Only ever extended; never changes what dayStats returns.
 */
const sampleCache = new Map<string, number[]>();

function samplesFor(seed: string, symbol: string, start: number, tMs: number): number[] {
  const key = `${seed}\u0000${symbol}\u0000${start}`;
  let samples = sampleCache.get(key);
  if (!samples) {
    if (sampleCache.size >= MAX_CACHED_DAYS) {
      const oldest = sampleCache.keys().next().value;
      if (oldest !== undefined) sampleCache.delete(oldest);
    }
    samples = [];
    sampleCache.set(key, samples);
  }
  // samples[i] is the price at start + (i + 1) * interval; only samples strictly before tMs count.
  while (start + (samples.length + 1) * SAMPLE_INTERVAL_MS < tMs) {
    samples.push(priceAt(seed, symbol, start + (samples.length + 1) * SAMPLE_INTERVAL_MS));
  }
  return samples;
}

/** Open (= Previous Close), high and low of the Trading Day so far, sampled every 5 minutes plus now. */
export function dayStats(seed: string, symbol: string, tMs: number): DayStats {
  const start = tradingDayStart(tMs);
  const open = priceAt(seed, symbol, start);
  const price = priceAt(seed, symbol, tMs);
  let high = Math.max(open, price);
  let low = Math.min(open, price);
  const samples = samplesFor(seed, symbol, start, tMs);
  const count = Math.max(0, Math.ceil((tMs - start) / SAMPLE_INTERVAL_MS) - 1);
  for (let i = 0; i < count; i++) {
    const p = samples[i] as number;
    if (p > high) high = p;
    if (p < low) low = p;
  }
  return { open, high, low, prevClose: open, price };
}
