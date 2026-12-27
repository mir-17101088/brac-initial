# Colour sign-off for BRAC

The District Directory uses BRAC's brand colours at 100%. To keep every text and control
readable for everyone (WCAG 2.x AA, in light and dark themes), a few new shades and usage
rules were needed. This page lists what BRAC is asked to approve. It does not block the
build: every colour is a design token, so any change BRAC asks for is one edit to
`docs/design-spec/tokens-jatra.json` followed by `pnpm tokens`.

The full audit is `CONTRAST-JATRA.md` in the project's design spec (307 colour pairs: 289
pass outright, 18 pass under a usage rule below, none fail).

## Please approve

| #   | What                                   | Colours                                                                                                                 | Why it is needed                                                                                                                                             |
| --- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A darker magenta for small text, light | `magenta-ink` #B1006A (6.82:1 on white)                                                                                 | Brand magenta #EC008C reaches 4.25:1 on white, below the 4.5:1 that text under 24px needs.                                                                   |
| 2   | A lighter magenta for small text, dark | `magenta-ink` #FE65AA (6.20:1 on the dark ground, 4.67:1 on raised panels)                                              | Brand magenta reaches 4.01:1 on the dark ground and 3.02:1 on raised panels. The logo, colour fields, map pins and large figures stay #EC008C.               |
| 3   | Chapter tints and dark chapter inks    | Tints: 88% white (light), 24% of the colour into the dark ground (dark). Inks: teal #53AC9A, purple #C97EE7 (dark only) | Pale panels behind chapter text, and readable chapter-coloured labels on dark grounds (4.65:1 or better). The brand guide uses the secondaries at 100% only. |
| 4   | Dark theme grounds                     | Ground #1C1D13, raised #27281C (Pantone Neutral Black C), deepest #121309 (footer, risk band)                           | A dark theme built on a brand colour rather than plain black. The white logo follows the existing reverse rule.                                              |
| 5   | Two supporting greys                   | Rejected status fill, dark: #55564A (next to Cool Gray 11 C). Inactive bars: #8A8B7E (raised from #4D4F53)              | The inactive month bars in the risk chart need 3:1 against their band.                                                                                       |

## Usage rules that keep brand colours readable

These need no new colours, but they limit where the brand colours appear.

- Brand magenta as text only at 24px and above (or bold 19px and above). Smaller magenta text
  uses item 1 or 2.
- White text on a magenta field only at 24px and above. Smaller text on magenta is black.
- Chapter colours (orange, cyan, teal, purple) as squares, route lines and edges are always a
  second cue: the chapter number or name carries the meaning.
- The highest risk level's red always has a white edge, and red is never the only cue.
- Map pins and clusters always have a 2px white ring.
- Magenta is never a pale tint behind text (the brand rule), so chapter 2 has no tinted panels.

## Sign-off

| Item | Approved | Change requested |
| ---- | -------- | ---------------- |
| 1    |          |                  |
| 2    |          |                  |
| 3    |          |                  |
| 4    |          |                  |
| 5    |          |                  |

| Name | Role | Date |
| ---- | ---- | ---- |
|      |      |      |
