# sarwatch

A mini trading app: browse stocks, watch their prices move live, inspect a stock's history, and star favourites. Prices are simulated but delivered the way a real market-data feed would deliver them.

## Language

**Stock**:
A tradeable company share listed in the app, identified by its Symbol and shown with a display name.
_Avoid_: Ticker (for the company), asset, instrument, equity

**Market**:
The set of Stocks the app lists. There is one Market, and every Stock belongs to it.
_Avoid_: Universe, catalog, symbol list, stock list (for the set; "stock list" is fine for the page)

**Symbol**:
The short uppercase code that uniquely identifies a Stock (e.g. `AAPL`). The key used everywhere a Stock is referenced.
_Avoid_: Ticker, code, id

**Tick**:
A single live price update for one Symbol: the new price and the time it happened.
_Avoid_: Trade, quote, update, event

**Price Feed**:
The source of live Ticks. Clients subscribe to Symbols and receive Ticks for them until they unsubscribe.
_Avoid_: Socket, stream, market data service

**Watchlist**:
The set of Stocks a signed-in user has starred. One per user, persisted on the server.
_Avoid_: Favourites, portfolio, saved stocks

**Star** (verb):
Add a Stock to the Watchlist. Unstar removes it.
_Avoid_: Favourite, follow, save, bookmark

**Candle**:
The open, high, low and close price of a Stock over one fixed time bucket. History is a series of Candles.
_Avoid_: Bar, OHLC, data point

**Period**:
The span of history shown on a chart (1D, 1W, 1M, 3M, 1Y, 5Y). Each Period implies a Candle bucket size.
_Avoid_: Range, timeframe, interval

**Trading Day**:
The 24-hour window starting at 00:00 UTC. The Market is always open; "today" always means the current Trading Day.
_Avoid_: Session, market hours, day (when the boundary matters)

**Previous Close**:
A Stock's price at the start of the current Trading Day. The baseline for today's Change.
_Avoid_: Prev, yesterday's price, open (that is a different figure)

**Change**:
The difference between a Stock's current price and a baseline, shown as a value and a percent. For today the baseline is the Previous Close; for a longer Period it is the first Candle.
_Avoid_: Delta, move, performance, gain/loss (as nouns for the figure)

**Mover**:
One of the five Stocks with the largest absolute Change percent today.
_Avoid_: Trending, hot stocks, top stocks
