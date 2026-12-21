import type { ReactNode } from "react";
import { copy } from "./copy";

/** Static decorative previews (aria-hidden): the card headings and paragraphs carry the meaning. */
const preview =
  "flex h-42 flex-col justify-center gap-3 rounded-md bg-bg px-5 text-ink text-[15px] leading-5";

const rows = [
  {
    initials: "NV",
    name: "NVIDIA",
    symbol: "NVDA",
    price: "$862.00",
    change: "▼ 18.00 (2.05%)",
    up: false,
  },
  {
    initials: "PF",
    name: "Pfizer",
    symbol: "PFE",
    price: "$28.44",
    change: "▲ 0.44 (1.57%)",
    up: true,
  },
];

/** [x index, high, low, open, close] on a 0..80 vertical scale (smaller is higher). */
const candles: [number, number, number, number, number][] = [
  [0, 10, 24, 14, 20],
  [1, 8, 22, 16, 12],
  [2, 12, 30, 14, 26],
  [3, 22, 38, 26, 34],
  [4, 28, 42, 36, 32],
  [5, 26, 40, 34, 36],
  [6, 24, 38, 36, 28],
  [7, 18, 34, 28, 22],
  [8, 16, 30, 22, 26],
  [9, 20, 34, 24, 30],
  [10, 22, 36, 30, 28],
  [11, 24, 38, 28, 32],
  [12, 26, 40, 32, 30],
  [13, 28, 44, 32, 40],
  [14, 36, 54, 40, 50],
  [15, 44, 60, 50, 56],
  [16, 50, 66, 56, 62],
  [17, 54, 70, 62, 60],
];

function Candles() {
  const step = 300 / candles.length;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 80"
      preserveAspectRatio="none"
      className="block h-20 w-full overflow-visible"
    >
      {candles.map(([i, high, low, open, close]) => {
        const x = (i + 0.5) * step;
        const top = Math.min(open, close);
        const height = Math.max(2, Math.abs(open - close));
        return (
          <path
            key={i}
            className={close >= open ? "text-down" : "text-up"}
            d={`M${x} ${high}V${low}M${x - 4} ${top}h8v${height}h-8z`}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </svg>
  );
}

const previews: Record<string, ReactNode> = {
  "price-list": (
    <div aria-hidden="true" className={preview}>
      {rows.map((row) => (
        <div key={row.symbol} className="flex items-center gap-3">
          <span className="type-caption grid size-10 flex-none place-items-center rounded-full bg-fill font-bold">
            {row.initials}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span>{row.name}</span>
            <span className="type-caption text-mute">{row.symbol}</span>
          </span>
          <span className="flex flex-col items-end">
            <span>{row.price}</span>
            <span className={row.up ? "type-caption text-up" : "type-caption text-down"}>
              {row.change}
            </span>
          </span>
        </div>
      ))}
    </div>
  ),
  watchlist: (
    <div aria-hidden="true" className={preview}>
      <span className="type-caption text-mute">Watchlist · 4</span>
      <div className="flex flex-wrap gap-2">
        {["AAPL", "MSFT", "NVDA", "V"].map((symbol) => (
          <span
            key={symbol}
            className="type-small inline-flex h-9 items-center gap-1.5 rounded-md bg-fill pr-3.5 pl-2.5"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="var(--star)">
              <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
            </svg>
            {symbol}
          </span>
        ))}
      </div>
    </div>
  ),
  charts: (
    <div aria-hidden="true" className={preview}>
      <Candles />
      <div className="type-caption flex gap-4 text-mute">
        {["1D", "1W", "1M", "1Y", "5Y"].map((period) => (
          <span key={period} className={period === "1M" ? "font-semibold text-ink" : undefined}>
            {period}
          </span>
        ))}
      </div>
    </div>
  ),
};

/** Per card: panel colour, title colour and body colour (band tokens, docs/design/PALETTE.md). */
const tones: Record<string, { card: string; title: string; body: string }> = {
  "price-list": {
    card: "bg-panel-deep",
    title: "text-on-panel-deep",
    body: "text-on-panel-deep-muted",
  },
  watchlist: { card: "bg-panel-green", title: "text-on-panel-green", body: "text-on-panel-green" },
  charts: { card: "bg-panel-pale", title: "text-on-panel-pale", body: "text-on-panel-pale" },
};

/** "What's in the app": a full-width `band`, three cards, three columns from 720px. */
export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-4 bg-band text-ink"
    >
      <div className="mx-auto w-full max-w-280 px-5 py-14 desk:px-8 desk:py-20">
        <h2 id="features-heading" className="type-display-h2 text-ink">
          {copy.features.heading}
        </h2>
        <ul className="mt-8 grid gap-1.5 desk:mt-12 desk:grid-cols-3">
          {copy.features.items.map((item) => {
            const tone = tones[item.id];
            return (
              <li key={item.id} className={`rounded-md px-5 pt-5 pb-6 ${tone?.card ?? "bg-fill"}`}>
                {previews[item.id]}
                <h3
                  className={`font-display mt-5 text-[26px] leading-8 font-bold tracking-[-0.03em] lowercase ${tone?.title ?? ""}`}
                >
                  {item.title}
                </h3>
                <p className={`type-body mt-2 font-semibold ${tone?.body ?? ""}`}>{item.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
