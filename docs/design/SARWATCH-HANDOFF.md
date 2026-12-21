# Sarwatch: design handoff spec

Sarwatch (working name, previously "Trade") is a watch-only stock app: a list of 32 US stocks with live prices, a detail view with a chart, and a watchlist behind sign-in. This spec covers the redesigned app screens and a new marketing page.

It is written for the engineer or coding agent implementing the designs in the existing app. The existing app looks like a Next.js project (the dev indicator is visible in the original screenshots) with Clerk for sign-in. Confirm the stack in the repo before starting.

## 1. How to use this spec

- **Source of truth for visuals:** the design source files (`*.dc.html`, exported from the design canvas as "Entire project"). Every measurement here was read from those files. Where this spec and a source file disagree, the source file wins for visuals and this spec wins for behaviour.
- **The source files are not production code.** They are single-file design components with inline styles and placeholder data. Rebuild them with the app's own components and data layer. Do not port the markup or the generated chart data.
- **Four source files hold everything.** The other files are one-line wrappers that mount these with different props.

| Source file | Screen | Props that switch its variants |
|---|---|---|
| `Main.dc.html` | Stock list (home) | `theme`, `layout`, `view` |
| `Detail.dc.html` | Stock detail, and the right-hand pane of the desktop list | `theme`, `layout`, `view`, `embed`, `stock` |
| `Landing.dc.html` | Marketing page | `theme`, `layout` |
| `Mascot.dc.html` | Animated mascot in the marketing hero | `theme`, `compact`, `height` |

- **Logo files** ship next to this spec: `logo-mark.svg`, `logo-wordmark.svg`, `logo-lockup-light.svg`, `logo-lockup-dark.svg`.

## 2. Decisions already made

These came out of design review. Do not reopen them without asking.

1. Flat canvas. No cards, no dividers, no drop shadows on content. The sort menu is the only surface with a shadow.
2. Monochrome, with one blue accent. Blue appears only on the primary button, starred stars, and the dot in the logo.
3. Price direction is a ▲ or ▼ glyph plus green or red on the **change** figure only. The price itself is never coloured.
4. **No flashing, highlighting or animating when a price updates.** Swap the number in place.
5. Stocks use two-letter monograms (first two letters of the ticker) in a grey disc. No company logos.
6. Navigation is a top app bar. No bottom tab bar.
7. The desktop stock list is a split view: list on the left, selected stock on the right.
8. The mascot is the blob with two candlestick eyes. The logo is the S with a blue dot. They are deliberately different.
9. Marketing copy is plain description. No slogans or catchphrases.

## 3. Design tokens

### 3.1 Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#0B0B0C` | Page background |
| `ink` | `#0A0A0A` | `#F4F4F4` | Primary text and icons |
| `mute` | `#6B6B6B` | `#9C9C9C` | Secondary text, captions, axis labels |
| `faint` | `#9A9A9A` | `#5E5E5E` | Disabled text and "coming soon" values only |
| `line` | `#8A8A8A` | `#6F6F6F` | Unstarred star outline, chart reference line, hover line |
| `fill` | `#F3F3F3` | `#1B1B1D` | The one grey: search field, pills, monogram discs, tiles, selected row, skeletons |
| `blue` | `#1554F0` | `#1554F0` | Primary button background (white text on it) |
| `star` | `#1554F0` | `#5B8CFF` | Starred star, logo dot. Lighter in dark mode for contrast |
| `up` | `#0A7D45` | `#3CCB7F` | Positive change text, rising chart |
| `down` | `#CF222E` | `#FF6B6B` | Negative change text, falling chart |

Text colours were chosen to pass 4.5:1 on both `bg` and `fill`. `faint` does not pass and is reserved for disabled content.

Light is the default theme. The theme toggle in the app bar switches between the two. Persist the choice.

### 3.2 Type

- **Family:** Geist Sans for all interface text. Fallback stack: `Geist, Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`.
- **Numerals:** `font-variant-numeric: tabular-nums` on the root, so it applies to every number.
- **Smoothing:** `-webkit-font-smoothing: antialiased`.
- **Logo wordmark:** Bricolage Grotesque Bold, supplied as outlines in the SVG files. Do not load that font; use the SVGs.

| Style | Size / line height | Weight | Tracking | Used for |
|---|---|---|---|---|
| Body | 15 / 20 | 400 | 0 | Default text, stock names (500) |
| Small | 14 / 20 | 500 | 0 | Tabs, sort, nav links, buttons in the app bar |
| Caption | 13 / 16 | 400 | 0 | Ticker under a name, change line in a row, footers |
| Micro | 12 / 16 | 400 | 0 | Column headers, chart axis labels, tooltip |
| Tag | 11 / 16 | 500 | 0 | "Soon" tags |
| Page title | 28 / 32 | 600 | -0.02em | "Markets" |
| Section title | 15 / 20 | 600 | 0 | "Today", "Fundamentals" |
| Stock name (detail) | 17 / 22 | 600 | 0 | Detail header |
| Price, phone | 40 / 1.1 | 600 | -0.03em | Detail price at phone width |
| Price, desktop page | 56 / 1.1 | 600 | -0.03em | Full detail page on desktop |
| Price, split pane | 44 / 1.1 | 600 | -0.03em | Right pane of the desktop list |
| Marketing H1 | 52 desktop, 34 phone / 1.08 | 600 | -0.035em | Hero headline |
| Marketing H2 | 40 desktop, 28 phone / 1.1 | 600 | -0.03em | Section headings |
| Marketing lead | 17 / 26 | 400 | 0 | Hero and section paragraphs |

### 3.3 Spacing, radius, sizes

- **Grid:** all spacing is a multiple of 4px.
- **Radius:** 12px for buttons, inputs, tiles, the selected row and the sort menu. Full (999px) for pills, discs and the search field. 16px for marketing feature panels. 24px for the marketing hero panel.
- **Touch targets:** every control is at least 44 × 44px, including ones that look smaller. For example, the tabs draw a 36px pill inside a 44px button, and the star is a 20px icon inside a 44px button.
- **App bar:** 56px tall on phone, 64px on desktop (72px on the marketing page at desktop). Side padding 20px on phone, 32px on desktop.
- **Stock row:** 60px tall. Monogram disc 40px. 12px gap between disc, name and figures.

## 4. Breakpoints and layout

One breakpoint: **720px**, measured on the page width.

| | Below 720px (phone) | 720px and up (desktop) |
|---|---|---|
| App bar | Logo, theme toggle, avatar or Sign in | Adds nav links: Markets, Portfolio (Soon), Alerts (Soon) |
| Stock list | One column, max 640px, 20px side padding, page scrolls | Split view, page scrolls with the list pinned (see 5.2) |
| Stock detail | One column, 20px side padding | One column, max 960px, centred |
| Marketing | Sections stack, 20px side padding | Max 1120px, 32px side padding, hero in two columns |

The designs were drawn at 390px and 1280px. Between those widths, columns flex; nothing has a fixed pixel width except the left list pane (520px) on desktop.

## 5. Stock list (home)

Source: `Main.dc.html`.

### 5.1 Phone layout, top to bottom

1. **App bar.** Logo lockup on the left (links home). On the right, the theme toggle and then either the account avatar (signed in) or a blue "Sign in" button (signed out).
2. **Title row.** "Markets" on the left. On the right, a caption: "32 stocks · Live", or "32 stocks · Offline" while reconnecting.
3. **Search field.** Grey pill, 44px tall, magnifier icon, placeholder "Search by symbol or name". A clear (×) button appears once there is text. Typed text is `ink`; the placeholder is `mute`.
4. **Indices** (marked "Soon"). Three columns: S&P 500, Nasdaq 100, Dow Jones, each showing "—" in `faint`. There is no data source for this yet.
5. **Top movers today.** A horizontally scrolling row of five tiles: the five stocks with the largest absolute change %. Each tile is 128px wide with the ticker, a small sparkline, the price in `mute` and the change % in `up` or `down`. The row bleeds to the screen edges so the next tile peeks in.
6. **Controls row.** Tabs on the left: "All" and "Watchlist · N" (N is the number of starred stocks; the count is hidden when signed out, loading or errored). Sort button on the right showing the current sort.
7. **Rows.** Monogram, then name over ticker, then price over "▲ 2.15 (1.16%)", then the star.
8. **Footer line.** "Market data is for information only, not investment advice."

Items 4 and 5 are hidden while the search field has text and on the Watchlist tab.

### 5.2 Desktop layout (split view)

The page scrolls as a whole; the left pane is pinned below the app bar (updated by ticket #40, see the Martistel handoff). Below the app bar are two panes, centred, with a 48px gap and 32px outer padding.

- **Left pane, 520px.** Title row, search, tabs and sort, then a column header ("Stock", "Price", "Change", "Change %"), then the rows. Only the rows scroll inside it; everything above them stays put.
  - Rows show three right-aligned columns instead of the stacked figures: price (84px), change with glyph (76px), signed change % (72px), then the star.
  - Clicking a row **selects** it. It does not navigate. The selected row gets a `fill` background with a 12px radius that extends 12px past the text on each side, and its monogram disc switches to `bg` so it stays visible.
- **Right pane, flexible, max 840px.** Shows the selected stock using the detail component in "embed" mode: monogram, name, ticker, a "Full page" link and the star on one line; then the price, the change line, the chart, the range and chart-type controls, and the "Today" stats. A 176px sidebar sits beside the detail: the top **five** movers as rows, then Indices (Soon). Clicking a mover row selects that stock.
- The first stock is selected on load. The star in the right pane and the star on the row are the same state.
- The right pane has no scrollbar of its own; the page scrolls.

### 5.3 Sorting, searching, tabs

- **Sort** opens a small menu with three options: Symbol (A to Z, default), Top gainers (change % descending), Top losers (change % ascending). The current option is bold on a `fill` background. Choosing one closes the menu.
- **Search** filters as you type, matching ticker or company name, case-insensitive.
- **Tabs** filter to all stocks or starred stocks. Search and sort apply within the current tab.

### 5.4 States

Each has its own artboard at 390px.

| State | Trigger | What shows |
|---|---|---|
| Default | Signed in, connected | As above, with four stocks starred in the mock |
| Reconnecting | Live connection dropped | A `fill` banner above the search field: "Reconnecting… Prices as of 12:54 PM". Prices stay visible. Price and change figures (and mover tiles) drop to 50% opacity. Caption reads "Offline" |
| No match | Search has no results | Empty state: "No match for “query”", with a "Clear search" button |
| Watchlist, signed out | Watchlist tab, not signed in | Empty state: "Sign in to see your watchlist", with a blue "Sign in" button that opens the Clerk modal |
| Watchlist, loading | Watchlist tab, fetching | Five skeleton rows with a soft light sweep |
| Watchlist, empty | Signed in, nothing starred | Empty state: "Nothing starred yet", with "Browse all stocks", which switches to the All tab |
| Watchlist, error | Fetch failed | Empty state: "Couldn't load your watchlist", with "Try again" |

**Empty-state pattern** (shared with 404 and error pages): 64px `fill` disc with a 24px line icon, 20px gap, bold 17/24 title, 8px gap, 14/20 body in `mute` at max 280px wide (two lines), 20px gap, 44px pill button. Centred, 64px above. The exact body copy for each state is in `Main.dc.html`.

**Stale rows.** The reconnecting state dims every row. The same 50% treatment should apply to an individual row whose price has gone stale while the rest are live. Note that 50% opacity takes the figures below 4.5:1 contrast; this was accepted for a temporary state.

**Signed out.** Tapping a star while signed out should open sign-in. The mock simply ignores the tap.

## 6. Stock detail

Source: `Detail.dc.html`. Reached from a row on phone, or from "Full page" in the desktop split view. It must also work as a direct link.

### 6.1 Layout, top to bottom

1. **App bar**, as on the list.
2. **Back row.** "‹ Markets" link on the left, star toggle on the right.
3. **Identity.** Monogram disc, company name, ticker underneath.
4. **Price.** Large, neutral colour.
5. **Change line.** "▼ 1.44 (0.74%)" in `up` or `down`, then a label in `mute` for the selected range: Today, Past week, Past month, Past year, Past 5 years. The figures are the change **over the selected range**, not always the day's change.
6. **Chart** with a value axis on the right and time labels underneath (see 6.2).
7. **Controls row.** Range selector on the left: 1D, 1W, 1M, 1Y, 5Y as plain text, the active one in `ink` at 600 with a 2px underline. Chart type on the right: a grey pill holding "Line" and "Candles"; the active segment has a `bg` background. On phone the segments show icons only.
8. **Disabled actions.** Three 48px buttons, Buy, Sell and Set alert, in `fill` with `faint` text and the `disabled` attribute, followed by: "Trading and price alerts are coming soon. For now, Sarwatch is watch-only." Not shown in the split-view pane.
9. **Today.** Open, High, Low, Prev close. Four columns on desktop, two on phone.
10. **Fundamentals** (marked "Soon"). Volume, Market cap, P/E ratio, 52-week range, all "—" in `faint`. Not shown in the split-view pane.
11. **Footer line**, as on the list.

### 6.2 Chart

- **Height:** 240px on phone, 360px on the desktop page, 280px in the split-view pane. The value axis takes 48px (phone) or 56px (desktop) on the right.
- **Line mode (default):** a 2px line with a gradient fill underneath, from 16% opacity at the top to 0 at the bottom. Line and fill take `up` or `down` according to the change over the selected range. A dot marks the latest point.
- **Candle mode:** each candle is `up` if it closed at or above its open, `down` otherwise. About 28 candles across on phone and 48 on desktop.
- **1D only:**
  - The time axis covers the whole session, 9:30 AM to 4:00 PM, and the line stops at the current time, so the right part of the chart is empty until the close.
  - A dashed line in `line` marks the previous close, labelled "Prev close 195.00" at the right.
  - "Today's" change is measured against the previous close, so the line can rise during the day while the change is still red.
- **Other ranges:** the line spans the full width and the change is measured from the first point.
- **Value axis:** round-number ticks (steps of 1, 2 or 5 times a power of ten), roughly four to six of them, in `mute`.
- **Hover (pointer devices):** a vertical line in `line`, a dot on the series, and a pill tooltip above the chart, in `ink` with `bg` text, reading "$194.21 · 11:05 AM" (or a date for longer ranges). The tooltip stays inside the chart at the edges. Touch behaviour was not designed.

**All chart data in the source files is generated placeholder data.** Wire the real series for each range and delete the generators.

### 6.3 States

| State | Trigger | What shows |
|---|---|---|
| Default | | Line chart, 1D |
| Candles | Chart type toggled | Candlesticks |
| Range loading | A new range was picked and is loading | The new range is underlined at once. The previous chart stays at 30% opacity under a centred `fill` pill: a spinner and "Loading 1M". The change line keeps the old range's figures until the data arrives |
| Chart error | Range failed to load | The previous chart at 8% opacity under: "Couldn't load the 1M chart", "The price above is still live.", and a "Try again" pill |
| Not found | Unknown ticker in the URL | The empty-state pattern: "We can't find “ZZZZ”", with a "Back to markets" pill. No stock header |

## 7. Marketing page

Source: `Landing.dc.html`. New page; it does not exist in the app yet.

| Section | Content |
|---|---|
| Header | Logo lockup, anchor links "Features" and "Coming later" (desktop only), theme toggle, blue button "Open the app" ("Open app" on phone) |
| Hero | H1 "Live prices and charts for 32 US stocks", a lead paragraph, one blue 48px button "Open the app". On the right (below on phone), a `fill` panel with a 24px radius holding the mascot: 420px tall on desktop, 320px on phone |
| Ticker strip | A full-width `fill` band with all 32 tickers, prices and change %, scrolling slowly to the left in a seamless loop |
| What's in the app | Three blocks: Price list, Watchlist, Charts. Each has a 168px `fill` panel with a small static illustration, a title and a paragraph. Three columns on desktop, stacked on phone |
| What isn't here yet | A short paragraph, then four items tagged "Soon": Buying and selling, Price alerts, Portfolio, Indices and key stats |
| Closing | H2 "Sarwatch is free and runs in your browser" and the same blue button |
| Footer | "© 2026 Sarwatch" and the not-investment-advice line |

Use the copy exactly as written in the source file. There is one primary action, "Open the app", and it links to the stock list.

**Claims to confirm before this ships.** The copy states that the app is free, that browsing needs no account, that a signed-in watchlist follows the user across devices, and that the four "Soon" items are planned. These were inferred during design and have not been confirmed.

### 7.1 Mascot

Source: `Mascot.dc.html`. A soft blob with two eyes shaped like candlesticks (an upright pill with a thin wick through it), a small blue dot at its shoulder, and a faint shadow underneath. In light mode the blob is `ink` with `fill` eyes; in dark mode it inverts. It is 220px wide on desktop and 180px on phone. It is built from plain HTML elements with CSS animation, not an image or a video.

It watches prices go past. Two price chips cross the panel behind it, one at a time: one along the top, then one along the bottom. The eyes slide toward whichever chip is crossing and the body leans with them.

## 8. Shared pieces

- **Logo.** The mark is a Bricolage Grotesque "S" with a blue dot on its upper end; the dot has a 3-unit ring in the background colour so it reads as separate. In the header the mark is 28px with a 6px gap to the wordmark. Use `logo-lockup-light.svg` and `logo-lockup-dark.svg`, or the mark and wordmark separately. In dark mode the dot uses `star` (`#5B8CFF`).
- **Theme toggle.** Icon button: a moon in light mode, a sun in dark mode. Label it "Switch to dark theme" or "Switch to light theme".
- **Account.** A 32px `fill` disc with the user's initials ("JL" is a placeholder), inside a 44px button. Use Clerk's user button if it can be styled to match.
- **Sign-in.** Clerk's modal, unstyled by this design.
- **Star.** Outline in `line` when off; filled `star` blue when on. It is a toggle button and never navigates.
- **"Soon" tag.** 11/16 text in `mute` on a `fill` pill with 6px side padding.
- **Toasts.** For failed actions such as a star that did not save. Not drawn. Use the app's existing toast in these tokens.
- **404 and error pages.** Use the empty-state pattern from 5.4.

## 9. Motion

Every animation below must stop under `prefers-reduced-motion: reduce`. With motion off, each element sits in its finished position and nothing is hidden.

| Element | Trigger | What happens | Duration | Easing |
|---|---|---|---|---|
| Logo dot | Page load | Scales from 0 to full size | 0.5s, once | `cubic-bezier(.2,.8,.2,1)` |
| Skeleton rows | While loading | A band of `bg` at 70% opacity sweeps left to right across the rows | 1.6s, loops | ease-in-out |
| Ticker strip | Always | The track slides left by half its width; the content is duplicated so the loop is seamless | 70s, loops | linear |
| Mascot outline | Always | The blob's corner radii morph between three shapes | 9s, loops | ease-in-out |
| Mascot float | Always | Moves up 8px and back; the shadow narrows to 84% in step | 4s, loops | ease-in-out |
| Mascot eyes and lean | Always | Eyes slide left to right along the top, then along the bottom, following the chips; the body tilts ±6° and shifts ±5px with them | 12s, loops | linear |
| Mascot blink | Between chips | Each eye squashes to 15% height briefly, twice per loop | within the 12s loop | linear |
| Price chips | Always | Each crosses the panel in turn, fading in and out at the edges | 12s loop, 6s per chip | linear |
| Blue dot | Always | Drifts 5px right and 7px up and back | 5s, loops | ease-in-out |

**Price updates do not animate.** See decision 4.

## 10. Accessibility

- Use real elements: `button` for actions and toggles, `a` for navigation, a labelled `input` for search.
- A phone row is one link (monogram, name and figures) plus a separate star button. Do not nest the star inside the link.
- On desktop, a row is a button with `aria-pressed` for the selected state, plus the star button.
- The star is a toggle with `aria-pressed` and a label that names the stock: "Add AAPL to watchlist" or "Remove AAPL from watchlist".
- Tabs and the range selector use `role="tablist"` and `role="tab"` with `aria-selected`. The sort menu uses `role="menu"` with `menuitemradio` items.
- The reconnecting banner and the range-loading pill are `role="status"`. The chart error is `role="alert"`.
- The chart is exposed as an image with a text alternative: "Apple Inc. share price, today: down 0.74%".
- Icon-only buttons (theme toggle, clear search, the phone chart-type buttons) need labels.
- Direction is never carried by colour alone: the glyph or a sign is always present.
- The ticker strip and the price chips behind the mascot are decorative and hidden from assistive technology.

## 11. Data the designs assume

| Field | Used for |
|---|---|
| Ticker, company name | Rows, monogram, detail header, search |
| Last price | Rows, detail price |
| Change and change % against the previous close | Rows, movers, 1D change line |
| Price series per range (1D, 1W, 1M, 1Y, 5Y), with open, high, low and close for candles | Chart |
| Day open, high and low, and previous close | "Today" stats, the previous-close line |
| Connection status and the time of the last update | "Live" or "Offline" caption, reconnecting banner |
| The signed-in user's starred tickers | Stars, Watchlist tab and count |

Not available yet and shown as "Soon": index levels, volume, market cap, P/E, 52-week range, trading, price alerts, portfolio.

Sparklines in the mover tiles need a short intraday series per stock. If that is expensive, reuse the 1D series downsampled to about 12 points.

## 12. Edge cases

- **Long company names** truncate with an ellipsis on one line. The ticker never truncates.
- **Prices of $1,000 or more** were not present in the data. The desktop price column is 84px; check that it fits a four-digit price with cents, and widen it if not.
- **Five-letter tickers** (GOOGL) fit the mover tiles at the designed size; six would not.
- **Zero change** is treated as up (▲, green).
- **Fewer than five stocks** in the movers row: show what there is.
- **A starred stock removed from the list** on the server: drop it from the watchlist count.
- **Market closed:** not designed. The "Live" caption and the 1D chart stopping mid-session both assume an open market. Decide what they show after the close.
- **Right-to-left and translated text** were not considered.

## 13. Open questions

1. **The name.** "Sarwatch" was chosen as a play on "sarwa". Sarwa is an existing investing platform in the UAE with a product called Sarwa Trade, so the name could be read as one of theirs. Fine for a private piece; revisit before any public launch.
2. The marketing claims listed in section 7.
3. Behaviour when the market is closed (section 12).
4. Chart hover on touch devices.
5. Whether the account button is Clerk's own component or a custom one.

## 14. What is real and what is placeholder

| Real, build as drawn | Placeholder, replace or confirm |
|---|---|
| Layout, tokens, type, spacing | All chart series and sparklines |
| Every state in sections 5.4 and 6.3 | The 32 prices and changes (copied from a screenshot of the running app) |
| Interactions in sections 5.2, 5.3 and 6 | Which stocks are starred, and the "JL" initials |
| Motion in section 9 | "12:54 PM" in the reconnecting banner |
| Copy in the app screens | The chart's time labels, which are hard-coded to December 2026 |
