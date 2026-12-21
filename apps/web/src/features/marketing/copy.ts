/**
 * All words on the marketing page (handoff 7 and decision 9: plain description, no slogans).
 * Components import from here so copy edits never touch markup.
 */
export const copy = {
  brand: "Sarwatch",
  header: {
    features: "Features",
    comingLater: "Coming later",
    openApp: "Open the app",
    openAppShort: "Open app",
  },
  hero: {
    /** Shown as "{headlinePrefix} {count} {headlineSuffix}". */
    headlinePrefix: "Live prices and charts for",
    headlineSuffix: "US stocks",
    lead: "Sarwatch lists a market of US stocks and shows their prices as they change. Open a stock to see its chart, and star the ones you want to keep track of. The prices are simulated.",
    cta: "Open the app",
  },
  features: {
    heading: "What's in the app",
    items: [
      {
        id: "price-list",
        title: "Price list",
        body: "Every stock with its current price and today's change, updating as new prices arrive. Search by name or symbol, and sort by symbol, top gainers or top losers.",
      },
      {
        id: "watchlist",
        title: "Watchlist",
        body: "Star a stock to add it to your watchlist. It is saved to your account, so you see the same watchlist on every device you sign in on.",
      },
      {
        id: "charts",
        title: "Charts",
        body: "Open a stock to see its price over one day, one week, one month, one year or five years, as a line or as candlesticks.",
      },
    ],
  },
  comingLater: {
    heading: "What isn't here yet",
    body: "Sarwatch only shows prices for now. These features are planned, and none of them are built yet.",
    items: ["Buying and selling", "Price alerts", "Portfolio", "Indices and key stats"],
  },
  closing: {
    heading: "Sarwatch is free and runs in your browser",
    body: "Browsing needs no account. You only sign in to save a watchlist.",
    cta: "Open the app",
  },
  footer: {
    copyright: "© 2026 Sarwatch",
    disclaimer: "Market data is for information only, not investment advice.",
  },
} as const;
