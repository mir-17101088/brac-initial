Checks on the production build output, run by `pnpm build` after `vite build`.

- `no-demo-markers.mjs`: the demo-only pending markers (`src/api/pending.ts`) must not reach
  `dist/` JS. Skipped for a demo build (`VITE_SHOW_PENDING=1`).
- `no-mock-code.mjs`: no MSW runtime, worker script or mock handler code in `dist/` unless
  `VITE_API_MODE=mock`, and no mock auth adapter unless `VITE_AUTH_ADAPTER=mock` (demo builds).
