# data-pipeline/fonts (owner: F2; source/ is F3's)

- `subset.ts` (`pnpm fonts`) subsets and instances `source/*.ttf` into `public/fonts/`. The
  faces come from `docs/design-spec/tokens-jatra.json` `type.font_face.faces` (file, unicode
  range, `font_weight` / `font_stretch` = the instancing box, `budget_kb`). It fails on an axis
  mismatch or an over-budget file. See `public/fonts/README.md` for the outputs.
- `check.ts` (`pnpm fonts:check`) runs the DESIGN-SPEC §10.4 checks on the shipped files (tnum,
  conjunct/reph/nukta shaping against the source, ink against each role's line box) and writes
  `data-pipeline/reports/font-checks.md`. `fonts.test.ts` asserts the same in `pnpm test`.
- After `pnpm fonts`, run `pnpm tokens` if the face list changed (the `@font-face` rules), then
  `pnpm data:name-fit` (it measures the shipped display subsets) and `pnpm fonts:check`.
