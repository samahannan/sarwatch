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

export interface Candle {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const MINUTE_MS = 60_000;
const SUBSAMPLES_PER_BUCKET = 12;
const WEEK_RESOLUTION_MIN = 10_080;
/** The epoch is a Thursday; weekly buckets are shifted four days so weeks start on Monday 00:00 UTC. */
const WEEK_GRID_OFFSET_MS = 4 * DAY_MS;

/** Start of the bucket containing `tMs` on the resolution grid (weekly buckets start on Monday). */
export function bucketStart(tMs: number, resolutionMin: number): number {
  const bucketMs = resolutionMin * MINUTE_MS;
  const offset = resolutionMin === WEEK_RESOLUTION_MIN ? WEEK_GRID_OFFSET_MS : 0;
  return Math.floor((tMs - offset) / bucketMs) * bucketMs + offset;
}

/**
 * Bounded LRU of closed Candles, keyed (seed, Symbol, resolution, bucket ts). A closed bucket never
 * changes (the simulation is pure), so it is computed once; only the open bucket is recomputed.
 */
export class CandleCache {
  private readonly entries = new Map<string, Candle>();
  hits = 0;
  misses = 0;
  constructor(readonly capacity = 20_000) {}

  get size(): number {
    return this.entries.size;
  }

  get(key: string): Candle | undefined {
    const value = this.entries.get(key);
    if (value === undefined) {
      this.misses++;
      return undefined;
    }
    this.hits++;
    // Re-insert to mark as most recently used.
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  set(key: string, value: Candle): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }
}

/**
 * Candles on the resolution grid (multiples of the resolution since the epoch, so 1D Candles align
 * to the Trading Day; weekly buckets are offset to start on Monday 00:00 UTC). `nowMs` caps the range: the bucket containing it is partial and closes at
 * the price at `nowMs`. Open = price at bucket start, so it equals the previous bucket's close.
 * High/low come from interior samples: every minute for 5-minute buckets, otherwise 12 evenly
 * spaced points (hourly buckets use the shared 5-minute samples of `dayStats`).
 */
export function candlesBetween(
  seed: string,
  symbol: string,
  fromMs: number,
  toMs: number,
  resolutionMin: number,
  nowMs: number,
  cache?: CandleCache,
): Candle[] {
  const bucketMs = resolutionMin * MINUTE_MS;
  const stepMs = resolutionMin === 5 ? MINUTE_MS : bucketMs / SUBSAMPLES_PER_BUCKET;
  const shared = stepMs === SAMPLE_INTERVAL_MS;
  const end = Math.min(toMs, nowMs);
  const out: Candle[] = [];
  for (let ts = bucketStart(fromMs, resolutionMin); ts < end; ts += bucketMs) {
    const closed = ts + bucketMs <= nowMs;
    const cacheKey = `${seed}\u0000${symbol}\u0000${resolutionMin}\u0000${ts}`;
    const cached = closed ? cache?.get(cacheKey) : undefined;
    if (cached) {
      out.push(cached);
      continue;
    }
    const close_t = Math.min(ts + bucketMs, nowMs);
    const open = priceAt(seed, symbol, ts);
    const close = priceAt(seed, symbol, close_t);
    let high = Math.max(open, close);
    let low = Math.min(open, close);
    for (let t = ts + stepMs; t < close_t; t += stepMs) {
      let p: number;
      if (shared) {
        const day = tradingDayStart(t);
        p = samplesFor(seed, symbol, day, t + 1)[(t - day) / SAMPLE_INTERVAL_MS - 1] as number;
      } else {
        p = priceAt(seed, symbol, t);
      }
      if (p > high) high = p;
      if (p < low) low = p;
    }
    const candle = { ts, open, high, low, close };
    if (closed) cache?.set(cacheKey, candle);
    out.push(candle);
  }
  return out;
}
