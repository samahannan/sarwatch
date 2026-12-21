import { MARKET_STOCKS } from "@sarwatch/protocol";

/** Per-Stock simulation parameters, keyed by Symbol: [base price in USD, daily volatility as a fraction]. Names live in the shared Market list. */
const PRICING: Readonly<Record<string, readonly [number, number]>> = {
  AAPL: [228, 0.016],
  MSFT: [425, 0.015],
  NVDA: [135, 0.032],
  GOOGL: [172, 0.018],
  AMZN: [205, 0.02],
  META: [590, 0.023],
  TSLA: [350, 0.04],
  AVGO: [170, 0.028],
  LLY: [780, 0.02],
  JPM: [240, 0.014],
  V: [310, 0.012],
  UNH: [520, 0.016],
  XOM: [112, 0.015],
  MA: [520, 0.013],
  COST: [960, 0.014],
  HD: [400, 0.015],
  PG: [168, 0.01],
  JNJ: [150, 0.01],
  NFLX: [900, 0.025],
  ABBV: [185, 0.015],
  BAC: [44, 0.017],
  CRM: [340, 0.022],
  ORCL: [175, 0.02],
  WMT: [92, 0.012],
  KO: [63, 0.009],
  CVX: [150, 0.014],
  MRK: [98, 0.013],
  AMD: [125, 0.032],
  PEP: [150, 0.01],
  TMO: [540, 0.015],
  ADBE: [450, 0.022],
  LIN: [440, 0.011],
  ACN: [360, 0.015],
  MCD: [295, 0.01],
  CSCO: [60, 0.013],
  ABT: [115, 0.012],
  WFC: [73, 0.017],
  DIS: [112, 0.018],
  GE: [190, 0.019],
  IBM: [225, 0.016],
  QCOM: [160, 0.023],
  INTU: [620, 0.022],
  TXN: [190, 0.017],
  CAT: [385, 0.017],
  VZ: [42, 0.011],
  AMGN: [280, 0.014],
  PFE: [26, 0.014],
  NOW: [1050, 0.025],
  ISRG: [540, 0.021],
  GS: [590, 0.017],
  UBER: [72, 0.027],
  AMAT: [180, 0.026],
  SPGI: [500, 0.013],
  RTX: [120, 0.015],
  T: [22, 0.012],
  PGR: [250, 0.014],
  LOW: [250, 0.016],
  BKNG: [4900, 0.019],
  HON: [220, 0.013],
  NEE: [72, 0.015],
  UNP: [235, 0.013],
  AXP: [300, 0.017],
  MS: [125, 0.018],
  BLK: [980, 0.015],
  SYK: [380, 0.014],
  ETN: [330, 0.02],
  ELV: [390, 0.017],
  C: [70, 0.019],
  LMT: [510, 0.013],
  BSX: [90, 0.016],
  TJX: [120, 0.013],
  MDT: [85, 0.012],
  SCHW: [78, 0.018],
  DE: [450, 0.016],
  PANW: [190, 0.026],
  MU: [95, 0.032],
  ADP: [290, 0.012],
  GILD: [92, 0.015],
  SBUX: [95, 0.018],
  ADI: [215, 0.019],
  CB: [275, 0.011],
  MMC: [220, 0.011],
  LRCX: [75, 0.029],
  INTC: [21, 0.027],
  CMCSA: [38, 0.015],
  BA: [170, 0.024],
  NKE: [75, 0.019],
  UPS: [125, 0.016],
  PYPL: [85, 0.024],
  COP: [103, 0.019],
  DUK: [112, 0.01],
  PLD: [110, 0.016],
  SHW: [350, 0.014],
  MDLZ: [58, 0.012],
  F: [10, 0.021],
  SNOW: [170, 0.034],
  ABNB: [130, 0.026],
  COIN: [250, 0.048],
  PLTR: [75, 0.042],
  PM: [120, 0.012],
};

export interface MarketStock {
  symbol: string;
  name: string;
  basePrice: number;
  /** Typical one-day move as a fraction of price (0.02 = 2%). */
  volatility: number;
}

/** The shared Market list (Symbol and name) joined with this server's pricing data. */
export const MARKET: readonly MarketStock[] = MARKET_STOCKS.map(({ symbol, name }) => {
  const pricing = PRICING[symbol];
  if (!pricing) throw new Error(`No pricing for Symbol ${symbol}`);
  return { symbol, name, basePrice: pricing[0], volatility: pricing[1] };
});

const BY_SYMBOL = new Map(MARKET.map((s) => [s.symbol, s]));

export function findStock(symbol: string): MarketStock | undefined {
  return BY_SYMBOL.get(symbol);
}

/** Symbols that have pricing data; the test compares this with the shared Market list. */
export const PRICED_SYMBOLS: readonly string[] = Object.keys(PRICING);
