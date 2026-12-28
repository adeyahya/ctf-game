# Design tokens

All UI values live in `webui/src/styles/tokens.css`. `app.css` uses only `var(--…)`.
`scripts/check-tokens.sh` (also run by `make check`) fails on raw colours, lengths,
durations, opacity or inline styles anywhere else.

If no token fits, add one named for its job (not its value), and derive it from
other tokens in its definition when it depends on them.

## Spacing (4 pt grid)

| Token | Value | Use |
|---|---|---|
| `--space-1` … `--space-12` | 4 to 48 px | Raw scale. Prefer the role tokens below. |
| `--gap-inline` | 8 | Icon to label, label to value, buttons in a row |
| `--gap-item` | 16 | Between items in one group |
| `--gap-group` | 32 | Between sections. Each level is about twice the one inside it. |
| `--gutter` / `--gutter-wide` | 16 / 32 | Page edge on phones / from 48rem up |

## Sizes

| Token | Use |
|---|---|
| `--tap-min` | 44 px minimum height and width of anything clickable. Separate from drawn size. |
| `--icon-size` | Drawn icon size (20 px). Icon buttons are still `--tap-min`. |
| `--control-pad-y` | Derived: vertical padding that makes a one-line control exactly `--tap-min` tall |
| `--sidebar-width`, `--measure`, `--panel-width` | Layout columns. `--measure` caps prose line length. |
| `--border-width`, `--marker-width`, `--focus-width`, `--focus-offset` | Hairlines, accent bars, focus ring |
| `--size-screen` | Full viewport height |

Breakpoints are fixed at 48rem (sidebar beside content) and 64rem (session panel
beside briefing), because CSS can't read custom properties in media queries.

## Type

Sizes are in `rem`, so the UI follows the browser's text-size setting. Tested
at 100%, 150% and 200% on a 375 px wide screen with no sideways scroll.

`--font-ui` (`IBM Plex Sans`, bundled offline via `@fontsource/ibm-plex-sans`) for
crisp technical UI and reading comfort; `--font-mono` (`JetBrains Mono`, bundled
via `@fontsource/jetbrains-mono` with `tabular-nums`) for commands, flags,
scores, timers, and mission codes.

## Colour

Named by job, with light values on `:root` and dark values under
`prefers-color-scheme: dark`, mirrored in `[data-theme="dark"]` for the toggle.

| Token | Use |
|---|---|
| `--color-bg / surface / surface-sunk` | Page, cards, wells and hover |
| `--color-ink / ink-muted` | Text, secondary text |
| `--color-line` | Borders and dividers |
| `--color-code-bg` | Code, commands, copyable values |
| `--color-defender(-soft)` | Defender role accent |
| `--color-attacker(-soft)` | Attacker role accent |
| `--color-learn(-soft)` | Optional course accent |
| `--color-pass / fail / draft (-soft)` | Check results and notices |
| `--color-on-accent` | Text on a filled accent button |

Components read `--accent` / `--accent-soft`, which `[data-role]` sets to the
role's colour, so one component serves both roles.

## Motion

`--ease-out` (things arriving, hover), `--ease-in-out` (things moving between
states), `--dur-fast` (hover, press), `--dur-base` (reveal, fade), `--dur-flow`
(SVG packet stream), `--dur-pulse` (SVG node highlight). Under
`prefers-reduced-motion` all durations become `0ms`.

## Icons

One inline SVG set in `index.html`: 24-unit grid, 1.75 stroke, round caps and
joins, `currentColor`. Use as `<svg class="icon"><use href="#i-name"/></svg>`.
