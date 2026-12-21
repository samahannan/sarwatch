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
  ts: z.number(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
});
export type Candle = z.infer<typeof CandleSchema>;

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

export const ERROR_CODES = ["unknown_symbol", "invalid_message"] as const;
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
