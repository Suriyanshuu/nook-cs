# Lesson figures

Instructional SVG diagrams in `web/public/figures/` for concept screens, and for worked-example steps (README §5 Imagery, §8). A lesson uses one with:

```json
"figure": { "src": "figures/<name>.svg", "alt": "…", "caption": "…" }
```

A worked-example step takes the same `figure` field. Use one visual per worked example, on the step it sums up (usually
the last).

The app inlines the SVG (it is not an `<img>`), so CSS classes and `var(--…)` tokens follow the theme. The lesson's
`alt` is the accessible name. Figures are never decorative: the Decorative images setting does not hide them.
`npm run lint-content` checks every rule marked (lint).

## Rules

- File name: lowercase letters, digits and hyphens, ending in `.svg` (schema).
- Root `<svg>` has a `viewBox` and no `width` or `height`, so it scales to the column and never scrolls sideways at 320 px (lint).
- Has a `<title>` naming the figure, as its first child (lint checks that it exists).
- No raster images (`<image>`, `data:image`), no `<script>`, no event attributes, no `<foreignObject>`, no animation
  (`<animate…>`, `<set>`, `@keyframes`) (lint).
- Colours only from theme tokens, never hex values. Prefer the diagram classes from `src/index.css`:
  `dg-box`, `dg-box-accent`, `dg-on`, `dg-line`, `dg-arrow`, `dg-text`, `dg-text-muted`, `dg-text-on`.
  Otherwise use `fill="var(--…)"` / `stroke="var(--…)"` or `currentColor` (which is `--text`) with these tokens:
  `--bg`, `--surface`, `--text`, `--text-muted`, `--accent`, `--accent-text`, `--accent-soft`, `--border`,
  `--focus`, `--ok`, `--ok-soft`, `--not-yet`, `--not-yet-soft`, `--code-bg`, `--code-string`, `--code-number`,
  `--code-keyword`. Fonts: `--font` (text), `--font-code` (code).
- Stroke width at least 2.
- Text at least 14 px when the figure is drawn at 288 px wide (a 320 px phone). For a viewBox `W` wide, font-size ≥
  14 × W ÷ 288. `dg-text` is 18 px, enough for a viewBox up to about 360 wide. Use the app font (`dg-text*` classes or
  `font-family="var(--font)"`).
  A worked-example step draws its figure inside a card, about 246 px wide on a 320 px phone: there, font-size ≥
  14 × W ÷ 246. Use a viewBox up to 300 wide with `dg-text`, or set `style="font-size:20px"` on each `<text>` (up to
  350 wide).
  `dg-text-muted` (15 px) is too small in a viewBox wider than about 300. A `dg-*` class sets the font in CSS, which
  beats a `font-family` attribute: for code, drop the class and use `fill="var(--text)" font-size="18"
  font-family="var(--font-code)"`.
- Never use colour alone: every coloured state also has a label, a digit or a pattern.
- Contrast: graphics and borders at least 3:1, text at least 4.5:1, against `--bg` and `--surface`, in every theme
  except Soft. Text on `--accent` uses `--accent-text` (`dg-text-on`).
- Words in `<text>` follow the content style guide (README §7) (lint).
- `alt` (lint): 20 characters or more, says what the diagram teaches (the values and the result), never starts with
  "image of" or "picture of". `caption` is one or two short sentences beside it. Both follow README §7 (lint).
- A visual is only for what the text cannot show (README §5, §16). Do not add one that only repeats the sentences or a
  table on the same screen. Labels, numbers and examples in the figure match the screen text and the lesson's own example.

## Shapes

Every flow chart uses the same shapes, so a learner reads them the same way everywhere.

- Start and End: a rounded box (`rx` = half the height) with `dg-on`, and the words Start or End in `dg-text-on`, bold.
  Every path ends at End.
- A step: a rectangle (`rx="6"`) with `dg-box`. A numbered step starts with its number, for example `1 Add 10`.
- A question: a diamond with `dg-box`, with the question inside, ending in `?`.
- Yes and No: a bold label beside the line that leaves the diamond. Yes goes down where possible; No goes to the side.
- Arrows: a `dg-line` with a `dg-arrow` head, from top to bottom (or left to right for a side branch). No arrow points up.
- Two branches join with lines into the next step or into End.
- A box that stands out (a result or an outcome) may use `dg-box-accent`, but it always has words, never colour alone.
