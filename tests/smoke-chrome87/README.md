Chromium 87 smoke test: loads the production build in a real Chromium 87 (the fleet's
browser) and fails on any console error, uncaught exception (including SyntaxError from
unsupported syntax), failed request or missing expected element. Owner: F1.

- `pnpm smoke87:install` downloads Chromium r809590 (87.0.4272.0) via @puppeteer/browsers.
- `pnpm build && pnpm smoke87` runs it. `--dist <dir>` points it at another build.
- Routes live in routes.json (`path` + a selector that must exist). F9 and feature agents add
  their routes there.
