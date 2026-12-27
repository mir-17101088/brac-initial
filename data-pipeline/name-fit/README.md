# name-fit

Step 5 of the pipeline (DESIGN-SPEC §10.4). Shapes each of the 64 district names (Bangla and
English) in Anek Bangla with HarfBuzz at the `display-xl` role (wght 700; 56 / 68 / 88 / 100 px
at compact / mobile / tablet / desktop; measures 264 / 318 / 480 / 472 px) and picks, per range,
the widest whole `wdth` from 75 to 100 that keeps the name on one line. A size step is added
only when wdth 75 still overflows (in practice: Chapainababganj in English).

```sh
node data-pipeline/name-fit/build.ts                       # source TTF in fonts/source/
node data-pipeline/name-fit/build.ts --font public/fonts/… # re-measure on the shipped subset
```

Outputs: `out/name-fit.json` (committed) and `reports/name-fit.md`. The contract carries it as
`DistrictCore.name_fit` (CR-3): `{bn, en}`, each `{wdth: {compact, mobile, tablet, desktop},
size: {…: px | null}}`. CSS: `font-stretch: calc(var(--fit-m) * 1%)` with `--fit-c/-m/-t/-d`
set from `wdth` and, English only, `--fs-*` from `size`.

Re-run whenever the font changes (F2's subset, or Kohinoor if BRAC licenses it). The tests
(`name-fit.test.ts`) check that HarfBuzz reproduces the Chrome measurement in the spec, that
every name fits and the fit is tight, that the dark theme's 660 weight is never wider, and that
the condensed Bangla names agree with §10.4 within one unit.
