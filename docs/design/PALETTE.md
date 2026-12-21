# Ledger palette

Paper and navy with a green accent. Layout, type (Sora + Figtree), 6px shapes, copy and behaviour are unchanged from the Martistel look; only colour values changed.

Note: the ticket (#33) called the Watchlist card `panel-teal`; after the green amendment it is `panel-green`.

Source of the decision: the throwaway prototype on branch `proto/palettes`, commit `f1c1fe3` (five palettes, three band treatments). Verdict: **palette B "Ledger"** with **band 3** (paper band; navy, green and pale-blue cards), plus the maintainer's green amendment (the prototype's teal `#0F766E` became green `#09BC8A`). Values live in `apps/web/src/app/globals.css` (`:root` and `.dark`), mapped into Tailwind in `@theme inline`; components use token classes, never hex.

## Two greens

- `green` (`#09BC8A`, both themes): surfaces and icons. It is about 2.3:1 on the light `bg` and 2.2:1 on `fill`, so it is never text or the focus ring on paper. Used for the starred star, the Watchlist card (`panel-green`), and in dark mode for the primary button.
- `green-text` (light `#0B8F6A`, dark `#09BC8A`): the same hue, darkened to pass 3:1 on `bg` and `fill` in light (3.9:1 and 3.6:1). Used for `accent` (display headings, logo S) and the light focus ring.

The light star uses the surface green by the maintainer's choice; its state is also conveyed by `aria-pressed` and its label, so the test exempts it in light (dark passes 3:1).

## Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FAFAF7` | `#0F1626` | Page background |
| `ink` | `#14213D` | `#ECEFF4` | Primary text and icons |
| `mute` | `#5B6478` | `#A6AFBF` | Secondary text, captions |
| `faint` | `#9AA3B2` | `#6B7488` | Disabled and "Soon" values only (not 4.5:1) |
| `line` | `#6B7488` | `#7C8699` | Unstarred star outline, reference and hover lines |
| `fill` | `#EEF1F5` | `#1A2234` | Surface tint: search, pills, monogram discs, selected row |
| `green` | `#09BC8A` | `#09BC8A` | Green surfaces and icons |
| `green-text` | `#0B8F6A` | `#09BC8A` | Green as text and focus ring |
| `blue` | `#14213D` | `#09BC8A` | Primary button (named `blue` for continuity) |
| `on-blue` | `#FFFFFF` | `#0F1626` | Text on the primary button |
| `star` | `#09BC8A` | `#09BC8A` | Starred star (= `green`) |
| `accent` | `#0B8F6A` | `#09BC8A` | Display headings, logo S (= `green-text`) |
| `up` | `#147A3A` | `#4ADE80` | Positive change |
| `down` | `#B91C1C` | `#F87171` | Negative change |
| `sky` | `#CFE8F3` | `#1E3A5F` | Hero panel, closing band, mover tile |
| `coral` | `#F6E7D8` | `#3B2E2A` | Mascot body, mover tile |
| `sun` | `#E9F3E1` | `#1F3A2E` | Active nav pill and tab, mover tile |
| `on-panel` | `#14213D` | `#ECEFF4` | Text on `sky`, `coral`, `sun` |
| `separator` | `#E3E6EB` | `#28324A` | Hairlines |
| `ring` | `#0B8F6A` | `#09BC8A` | Focus ring |

Light `up` is `#147A3A`, nudged from the prototype's `#15803D` (4.43:1 on `fill`, below 4.5:1).

## Feature band tokens ("what's in the app")

| Token | Light | Dark | Use |
|---|---|---|---|
| `band` | `#EEF1F5` | `#1A2234` | Section background (H2 is `ink`) |
| `panel-deep` | `#14213D` | `#24365F` | Price list card (dark is lifted so the card reads against `band`: 1.34:1, the test requires 1.3:1) |
| `panel-green` | `#09BC8A` | `#09BC8A` | Watchlist card |
| `panel-pale` | `#CFE8F3` | `#1E3A5F` | Charts card |
| `on-panel-deep` | `#FFFFFF` | `#FFFFFF` | Title on `panel-deep` |
| `on-panel-deep-muted` | `#DCE7F3` | `#DCE7F3` | Body on `panel-deep` |
| `on-panel-green` | `#14213D` | `#14213D` | Title and body on `panel-green` (about 6.5:1) |
| `on-panel-pale` | `#14213D` | `#DCE7F3` | Title and body on `panel-pale` |

## Mascot and logo

| Token | Light | Dark | Use |
|---|---|---|---|
| `mascot-body` | `#09BC8A` | `#09BC8A` | Mascot body (= `green`) |
| `mascot-ink` | `#14213D` | `#14213D` | Mascot eyes (6.5:1 on the body in both themes) |
| `mascot-dot` | `#14213D` | `#14213D` | Mascot dot (= `mascot-ink`) |

The mascot shadow is `rgba(20,33,61,.18)`. In dark the two price chips get a 1px `separator` border so they do not merge with the panel.

The logo S is `accent`; its dot is `ink` (navy on paper, cream in dark) with a 3px `bg` ring.

The prototype's teal-card body (`#E6FFFA`) is gone: navy on green replaces white on teal. The inner previews keep `bg` and `ink`.

`apps/web/src/app/tokens.test.ts` checks all of these pairs in both themes.
