Contract (OpenAPI 3.1, source of truth for front end and backend). Owner: F4 (contract
steward); changes go through F4 as requests. Read docs/handoff/API-CONTRACT.md first.

`pnpm api:lint` · `pnpm api:bundle` (→ api/dist) · `pnpm api:gen` (→ src/api/generated) ·
`pnpm api:check` · `pnpm test:contract`. Tooling: `api/tools/api.mjs`.
