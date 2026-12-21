# Martistel look: design handoff

A restyle of sarwatch. Functionality, information architecture, routes, states and copy are unchanged; this document covers only theme, look and feel, and type. It was derived from the design boards exported as "Trade redesign" (boards titled "… · Martistel look"), unpacked into `templates/` and captured in `screens/`. Where this document and a template disagree, the template wins for visuals and the original `../SARWATCH-HANDOFF.md` wins for behaviour and states.

> **Note (ticket #46): Indices are dropped from the app.** The board shows an Indices block (S&P 500, Nasdaq 100, Dow Jones, each a dash and a Soon tag) in the phone column under the search and in the desktop pane sidebar under the movers. Both are removed: the app has no index data, so the block was only a placeholder. Wherever this document or a template mentions "indices", ignore it. Fundamentals and the disabled trade actions stay, and the marketing page's "Indices and key stats" Soon item stays.

## What is in this folder

| Path | What it is |
|---|---|
| `templates/market-list.dc.html` | Stock list (phone layout) with search, indices (dropped, see note below), movers, tabs and rows. Inline styles; colour tokens appear as `{{c.bg}}`, `{{c.ink}}` and so on. |
| `templates/detail-and-split-pane.dc.html` | Stock detail; also the desktop split view's right pane (`embed`). |
| `templates/marketing-page.dc.html` | Marketing page sections. |
| `templates/mascot.dc.html` | Mascot markup, keyframes and props. |
| `screens/*.png` | Full-page captures of each board at 390 and 1280. |

The templates are design source, not production code: rebuild with the app's components and tokens.

## Decisions carried over

Handoff decisions 1 (flat canvas), 3 (direction on the Change only, never on the price), 4 (no price animation), 5 (monograms), 6 (top app bar), 7 (desktop split view), 8 (mascot and logo distinct) and 9 (plain copy) still apply. Decision 2 (monochrome with one blue accent) is replaced by the palette below: warm neutrals, orange as the single accent, a yellow primary button, and coloured panels on the marketing page only.

## Tokens

Same token names as before, new values. Light is the design; dark is derived here (no dark board exists) and must pass the contrast test (4.5:1 for `ink`, `mute`, `up`, `down` on `bg` and `fill`; `on-blue` on `blue`).

| Token | Light | Dark (derived) | Use |
|---|---|---|---|
| `bg` | `#F9F9F9` | `#1E1714` | Page background |
| `ink` | `#5A4847` | `#F3EBE3` | Primary text and icons (warm brown / cream) |
| `mute` | `#7A6665` | `#B8A9A1` | Secondary text, captions, axis labels |
| `faint` | `#A8999A` | `#7E7069` | Disabled and "Soon" values only (not 4.5:1) |
| `line` | `#7A6665` | `#8E7F77` | Unstarred star outline, chart reference and hover lines |
| `fill` | `#F7EBD6` | `#2B221E` | The one surface tint: search field, pills, monogram discs, selected row, skeletons, tiles. Deepened from the board's `#FFF4E2` (2026-12-21) so it separates from the paper background; light `up` moved to `#097640` to keep 4.5:1 on it. |
| `blue` | `#F3DF9A` | `#F3DF9A` | Primary button background. Named `blue` for continuity; it is yellow. |
| `on-blue` | `#3A2C2B` | `#3A2C2B` | Text on the primary button |
| `star` | `#FF794A` | `#FF8A5E` | Starred star, logo dot, active markers |
| `accent` | `#E9571F` | `#FF9A70` | Display headings (page title, marketing H1, feature titles) |
| `up` | `#097640` | `#3CCB7F` | Positive change, rising chart |
| `down` | `#CF222E` | `#FF6B6B` | Negative change, falling chart |
| `sky` | `#55BFE7` | `#55BFE7` | Marketing hero panel, "charts" card, closing band, one mover tile colour |
| `coral` | `#FF794A` | `#FF794A` | Marketing "watchlist" card, mascot body, one mover tile colour |
| `sun` | `#F3DF9A` | `#F3DF9A` | Marketing "what's in the app" band, active nav pill, active tab |
| `on-panel` | `#3A2C2B` | `#3A2C2B` | Text on `sky`, `coral`, `sun` panels (always dark) |
| `separator` | `#E6E4E5` | `#3A2F2A` | Hairlines where the templates use `#E6E4E5` |

Dark values that fail the contrast test may be nudged; keep the hue family.

## Type

- **Body: Figtree** (weights 300–900 available; use 500 as the default body weight, 600 for labels and names, 700 for emphasis). Fallback `Figtree, Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`. Base 15px / 20px, `tabular-nums`, antialiased.
- **Display: Sora** (weights 100–800). Fallback `Sora, Figtree, sans-serif`. Used for: the page title ("markets", 28 / 32, 700, -0.03em, lowercase, colour `accent`), section titles ("today", "fundamentals", "top movers today": 14 / 20, 700, lowercase, `ink`), the big price (Sora 700, -0.03em, same sizes as before: 40 phone, 56 desktop, 44 pane), tab and nav labels (12 / 20, 500, lowercase in the list template), the marketing H1 (Sora 800, orange `accent`), marketing H2s (Sora 700, lowercase, e.g. "what's in the app"), feature card titles (Sora 700, lowercase, `accent` on the cream card, `on-panel` on coloured cards), the logo wordmark stays the SVG.
- Load both through `next/font/google` (self-hosted at build), with `display: swap`. Remove Geist.
- Lowercase is a display convention for Sora headings only; body copy, buttons, names and Symbols keep normal case.

## Shape and surfaces

- Radii: 6px for buttons, inputs, tiles, the selected row, cards and the sort menu; 4px for small chips and badges; 999px for pills (tabs, Soon tag, the search field stays a 6px rounded field in the templates: check `market-list.dc.html`). Marketing cards 6px, hero panel 6px, mover tiles 6px.
- No shadows except the sort menu (`0 0 0 1px fill, 0 12px 32px rgba(0,0,0,.14)`) and the focus ring (`0 0 0 3px bg` behind the starred star).
- Primary button: `sun`/`blue` background, `on-blue` text, Figtree 600, 44px (48px marketing hero), 6px radius.
- Active nav item and active tab: a `sun` pill behind the label; inactive labels `mute`.
- Search field: `fill` background, `mute` placeholder, 6px radius, 44px.
- Rows: unchanged layout; selected row `fill` background with 6px radius; monogram disc `fill` with `ink` initials (Figtree 600).
- Star: outline `line` when off, filled `star` orange when on.
- Mover tiles (phone and pane): 6px radius, backgrounds cycle `coral`, `sky`, `fill`; Symbol in Sora 700 `on-panel`; price `on-panel`; the Change as a small white pill (`bg` at 90%) with `up`/`down` text; sparkline stroke `on-panel`.
- Chart: unchanged behaviour; line colour `up`/`down`; gradient fill 16% to 0; Previous Close dashed in `line`; axes in `mute` Figtree 12.
- Reconnecting banner, empty states, skeletons: same structure, `fill` surfaces, 6px radius; empty-state action is a `fill` pill, primary (Sign in) uses `blue`.

## Marketing page

Same sections, same copy as reviewed in wave 4, new look:

- Header 56 / 72px, logo lockup (orange `S` with yellow dot), anchors `mute`, primary button `blue`/`sun`.
- Hero: H1 in Sora 800 `accent`; lead in Figtree 500 `mute`; primary button; right panel `sky` with 6px radius holding the mascot.
- Ticker strip: `fill` band, Symbol Figtree 700 `ink`, price `ink`, Change in `up`/`down`.
- "what's in the app": a full-width `sun` band; three cards with white inner previews: Price list (cream card, title `accent`), Watchlist (`coral` card), Charts (`sky` card). The inner previews are static illustrations of a row list, starred chips and a candle chart.
- "what isn't here yet": on `bg`; five items each with an outlined geometric numeral badge (octagon, circle, diamond, pentagon, hexagon), a title with a Soon tag, and a one-line description (`mute`).
- Closing: full-width `sky` band, H2 Sora 700 `on-panel`, primary button.
- Footer: `mute` Figtree 13.

QA round 1 (#36):

- The ticker strip runs a 120 s loop.
- "what isn't here yet" has five Soon items, including Mobile app. Maintainer-supplied illustrations (tokenised, sources in `assets/`) replace the numeral badges and icons, and each item has a one-line description. The Mobile app illustration is drawn in-house pending an export.
- Smooth scrolling is scoped to the marketing page (`data-marketing-page` on its layout), so app pages and route changes never animate.

## Mascot

Keep the existing markup and animations (morph, float, gaze and lean, blink, chips, dot). Recolour: body `coral` (`blobColor`), eyes `#3A2C2B` (`eyeColor`), dot `sun` (`dotColor`), shadow `rgba(58,44,43,.18)`, panel `sky`. The blob is rounder than before (see `mascot.dc.html` keyframes `sw-morph`). Chips are white pills with `ink` text.

## App bar

Logo lockup: the S sits in a coral rounded tile (16/64 radius) as an app icon, sand glyph, dark dot, wordmark in `ink` (QA round 2 decision; also the favicon `icon.svg`), nav labels in Figtree 600 `mute` with the active one on a `sun` pill, Soon tags, theme toggle, account disc `fill` with `ink` initials.

## Split view layout (pane sidebar)

Supersedes the "fixed to the viewport, the pane scrolls on its own" rule of handoff 5.2 (ticket #40). A prototype branch compared four pane layouts (`proto/pane-layout`, commit `4815b40`, variant C): the verdict was C, a movers sidebar beside the detail, with one change, that the pane has no scrollbar of its own.

- The **page scrolls**. The right pane is in normal flow with no overflow. The app bar is sticky.
- The **left section** (title, search, tabs, sort, column header, rows) is `position: sticky` below the app bar at `calc(100dvh - var(--app-bar-h) - var(--footer-h))` (`--footer-h` is the 64px footer plus 8px page padding, so the section ends short of the page end and stays pinned through the last scroll); its row list is the scroller (and the desktop virtualiser's scroll element). `--app-bar-h` is 56px on a phone and 64px from 720px.
- The pane is the detail on the left and a 176px sidebar on the right: **Top movers today** as five full-width rows (Symbol over price, Change % pill; coral, sky, fill in turn), and nothing under it (Indices were dropped, see below). No horizontal scrolling. The sidebar sits beside the detail from about 1192px windows (560px of pane width); below that it drops under the detail, as columns that stack to one when narrow.
- The Watchlist tab hides the sidebar; the detail takes the whole pane.
- Phone unchanged: horizontal mover tiles.

## Zero change is neutral

Supersedes handoff 12, "Zero change is treated as up" (maintainer's final review, ticket #47). A Change of exactly zero is neither up nor down: it has no `up` or `down` colour, it takes `mute`, and it shows a neutral glyph (an en dash, not ▲ or ▼) hidden from screen readers, which hear "unchanged". This applies everywhere a Change is shown: rows, Mover tiles and their sparklines, the ticker strip and mascot chips, the detail's change line, and the chart (the line and its gradient use `ink` rather than `up`). The percent is shown without a sign ("0.00%"). Direction in text is never a bare glyph: `ChangeFigure` hides the glyph and adds screen-reader text.

## Not changing

Routes, components' behaviour, states, accessibility semantics, animations' timings, copy, the Market count, the rest of the split-view rules, the feed, the Watchlist API.
