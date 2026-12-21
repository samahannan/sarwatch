import { z } from "zod";

/** Short uppercase code identifying a Stock, e.g. `AAPL`. */
export const SymbolSchema = z
  .string()
  .regex(/^[A-Z]{1,5}$/, "Symbol must be 1-5 uppercase letters");
export type StockSymbol = z.infer<typeof SymbolSchema>;

export const StockSchema = z.object({ symbol: SymbolSchema, name: z.string().min(1) });
export type Stock = z.infer<typeof StockSchema>;

/** Response body of `GET /stocks`. */
export const StocksResponseSchema = z.object({ stocks: z.array(StockSchema) });
export type StocksResponse = z.infer<typeof StocksResponseSchema>;

export const PERIODS = ["1D", "1W", "1M", "1Y", "5Y"] as const;
export const PeriodSchema = z.enum(PERIODS);
export type Period = z.infer<typeof PeriodSchema>;

export const CandleSchema = z.object({
  /** Bucket start, unix milliseconds (like Tick `ts`). */
  ts: z.number(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
});
export type Candle = z.infer<typeof CandleSchema>;

const MINUTE_MS = 60_000;
/** A Trading Day is one UTC calendar day. */
export const TRADING_DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * Candle resolutions in minutes. Minutes are canonical (in requests and responses); the Finnhub
 * codes `D` (1440) and `W` (10080) are also accepted in the query and normalised.
 */
export const RESOLUTIONS = [5, 60, 240, 1440, 10080] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export const PERIOD_CONFIG: Record<Period, { resolution: Resolution; spanMs: number }> = {
  /** The 1D span is nominal: the range starts at the start of the current Trading Day. */
  "1D": { resolution: 5, spanMs: TRADING_DAY_MS },
  "1W": { resolution: 60, spanMs: 7 * TRADING_DAY_MS },
  "1M": { resolution: 240, spanMs: 30 * TRADING_DAY_MS },
  "1Y": { resolution: 1440, spanMs: 365 * TRADING_DAY_MS },
  "5Y": { resolution: 10080, spanMs: 5 * 365 * TRADING_DAY_MS },
};

/** Candle range for a Period at `nowMs` (unix ms): `from` inclusive, `to` = now. */
export function periodRange(
  period: Period,
  nowMs: number,
): { from: number; to: number; resolution: Resolution } {
  const { resolution, spanMs } = PERIOD_CONFIG[period];
  const from =
    period === "1D" ? Math.floor(nowMs / TRADING_DAY_MS) * TRADING_DAY_MS : nowMs - spanMs;
  return { from, to: nowMs, resolution };
}

const RESOLUTION_ALIASES: Record<string, string> = { D: "1440", W: "10080" };

const ResolutionSchema = z.preprocess(
  (v) => (typeof v === "string" ? (RESOLUTION_ALIASES[v] ?? v) : v),
  z.coerce.number().refine((n): n is Resolution => (RESOLUTIONS as readonly number[]).includes(n), {
    message: `resolution must be one of ${RESOLUTIONS.join(", ")} (minutes) or D, W`,
  }),
) as unknown as z.ZodType<Resolution, unknown>;

/** Query of `GET /candles`. `from` and `to` are unix milliseconds (not Finnhub's seconds). */
export const CandlesQuerySchema = z
  .object({
    symbol: SymbolSchema,
    resolution: ResolutionSchema,
    from: z.coerce.number().int().nonnegative(),
    to: z.coerce.number().int().nonnegative(),
  })
  .refine((q) => q.from <= q.to, { message: "from must not be after to", path: ["from"] });
export type CandlesQuery = z.infer<typeof CandlesQuerySchema>;

/** Response body of `GET /candles`; `resolution` is in minutes. */
export const CandlesResponseSchema = z.object({
  symbol: SymbolSchema,
  resolution: z.number(),
  candles: z.array(CandleSchema),
});
export type CandlesResponse = z.infer<typeof CandlesResponseSchema>;

// Client -> server

export const SubscribeMessageSchema = z.object({
  type: z.literal("subscribe"),
  symbol: SymbolSchema,
});
export const UnsubscribeMessageSchema = z.object({
  type: z.literal("unsubscribe"),
  symbol: SymbolSchema,
});
export const ClientMessageSchema = z.discriminatedUnion("type", [
  SubscribeMessageSchema,
  UnsubscribeMessageSchema,
  z.object({ type: z.literal("pong") }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

// Server -> client

/** First message after subscribing: the current Tick plus the Trading Day figures. */
export const SnapshotMessageSchema = z.object({
  type: z.literal("snapshot"),
  symbol: SymbolSchema,
  price: z.number(),
  ts: z.number(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  prevClose: z.number(),
});
export type SnapshotMessage = z.infer<typeof SnapshotMessageSchema>;

export const TickMessageSchema = z.object({
  type: z.literal("tick"),
  symbol: SymbolSchema,
  price: z.number(),
  ts: z.number(),
});
export type TickMessage = z.infer<typeof TickMessageSchema>;

export const ERROR_CODES = ["unknown_symbol", "invalid_message", "too_many_subscriptions"] as const;
export const ErrorMessageSchema = z.object({
  type: z.literal("error"),
  code: z.enum(ERROR_CODES),
  message: z.string(),
  symbol: z.string().optional(),
});
export type ErrorMessage = z.infer<typeof ErrorMessageSchema>;

export const PingMessageSchema = z.object({ type: z.literal("ping") });
export const PongMessageSchema = z.object({ type: z.literal("pong") });

export const ServerMessageSchema = z.discriminatedUnion("type", [
  SnapshotMessageSchema,
  TickMessageSchema,
  ErrorMessageSchema,
  PingMessageSchema,
  PongMessageSchema,
]);
export type ServerMessage = z.infer<typeof ServerMessageSchema>;

export function parseClientMessage(input: unknown) {
  return ClientMessageSchema.safeParse(input);
}

export function parseServerMessage(input: unknown) {
  return ServerMessageSchema.safeParse(input);
}

/** Response body of `GET /api/watchlist`: the signed-in user's starred Symbols, oldest first. */
export const WatchlistSchema = z.object({ symbols: z.array(SymbolSchema) });
export type Watchlist = z.infer<typeof WatchlistSchema>;

/** Path parameter of `PUT` and `DELETE /api/watchlist/:symbol`. */
export const WatchlistParamsSchema = z.object({ symbol: SymbolSchema });
export type WatchlistParams = z.infer<typeof WatchlistParamsSchema>;

export { findMarketStock, MARKET_STOCKS } from "./market";
