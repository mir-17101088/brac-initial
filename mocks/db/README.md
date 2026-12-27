In-memory stateful store seeded from fixtures (`db`), the personas behind the mock bearer
tokens, and cursor pagination. One db per JavaScript context (the browser worker, each Vitest
file, the HTTP server); `reset()` (or `POST /__mock/reset`) goes back to the fixtures. Owner: F7.
