Contract tests (Ajv 2020 against the bundled OpenAPI spec). Owner: F4.

- `contract.test.ts`: every example validates against its schema; error envelopes agree with
  `api/errors.yaml`; the generated tables match the YAML; conventions (theme pref,
  pagination, Idempotency-Key).
- `mock-api.test.ts` (F7): every mock API response validates against the schema its
  operation documents; every fixture is served with its `X-Demo-Pending`; problem+json,
  request id, ETag/304, unknown parameters, auth, Idempotency-Key, injection and the
  `/__mock` controls. More mock API tests: `tests/mock-api/` (HTTP server, persona flow).
- `live.test.ts`: read-only run against a real backend, skipped unless `CONTRACT_BASE_URL`
  is set (see docs/handoff/API-CONTRACT.md §12).
