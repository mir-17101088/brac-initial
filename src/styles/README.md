# src/styles (owner: F2)

- `tokens.css`, `tokens.ts`: GENERATED from `docs/design-spec/tokens-jatra.json` (Jatra v2,
  DESIGN-SPEC §10.8) by `pnpm tokens` (`build-tokens.mjs` + the pure `render-tokens.ts`).
  `tokens.test.ts` fails when either file is stale, re-checks the §10.3 key contrast pairs,
  the brand rules and the boot script. The JSON is a copy of the design lead's canonical
  file in `Desktop/Brac/docs/design-spec/`; refresh with
  `node src/styles/build-tokens.mjs --from <path>`.
- Light values sit on `:root`; dark overrides (only what differs; chapter fields are shared)
  on `:root[data-theme="dark"]` and, for the no-JS case, `@media (prefers-color-scheme: dark)
{ :root:not([data-theme="light"]) }`. Motion gates: `html.rm` (and the reduced-motion
  query) cap every `--dur-*` at 120ms; `html.lite` stops them.
- `base.css`: imports tokens.css; reset, Anek type helpers, `.district-name` fit
  (`--fit-c/m/t/d` inline, guarded by `html.fonts-ok`), two-tone focus ring, skip link,
  ratio boxes, `.glass-ctl`, `.theme-swap`, the rm/lite gates. Imported once by
  `src/app/main.tsx`.
- The boot script (theme + gates before first paint) is inline in `index.html`.
- For the shell (F9): `setTheme(p)` writes `localStorage['bd.theme']`, both attributes and the
  theme-color meta (`themeColor`, `STORAGE` in tokens.ts), toggles `html.theme-swap` for one
  frame, and sets `html.fonts-ok` after `document.fonts.load(fontProbe.font, fontProbe.text)`.
