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
    lead: "Sarwatch lists US stocks and shows their prices as they change. Open a stock to see its chart, and star the ones you want to keep track of. The prices are simulated.",
    cta: "Open the app",
  },
  features: {
    heading: "What's in the app",
    items: [
      {
        id: "price-list",
        title: "Price list",
        body: "Every stock with its current price and today's change, updated as new prices arrive. Search by symbol or name, and sort by symbol, top gainers or top losers.",
      },
      {
        id: "watchlist",
        title: "Watchlist",
        body: "Star a stock to add it to your watchlist. Starring needs a sign-in, and the watchlist is saved to your account, so it is the same on every device.",
      },
      {
        id: "charts",
        title: "Charts",
        body: "Each stock has a chart of its price over one day, one week, one month, one year or five years, drawn as a line or as candlesticks.",
      },
    ],
  },
  comingLater: {
    heading: "What isn't here yet",
    body: "You can't buy or sell on Sarwatch. For now it only shows prices, charts and a watchlist. These features are planned:",
    items: [
      {
        id: "buying-selling",
        title: "Buying and selling",
        body: "Place an order from a stock's page.",
      },
      {
        id: "price-alerts",
        title: "Price alerts",
        body: "Get a notification when a stock reaches a price you choose.",
      },
      { id: "portfolio", title: "Portfolio", body: "See what you own and how it's doing." },
      {
        id: "indices-stats",
        title: "Indices and key stats",
        body: "The S&P 500, Nasdaq 100 and Dow, plus volume, market cap and P/E.",
      },
      {
        id: "mobile-app",
        title: "Mobile app",
        body: "Use the same prices, charts and watchlist in an app on your phone.",
      },
    ],
  },
  closing: {
    heading: "Sarwatch is free and runs in your browser",
    body: "Browsing needs no account. You sign in only to star stocks and keep a watchlist.",
    cta: "Open the app",
  },
  footer: {
    copyright: "© 2026 Sarwatch",
    disclaimer: "Prices are simulated. Nothing here is real market data or investment advice.",
  },
} as const;
