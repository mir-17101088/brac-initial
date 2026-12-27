ApiClient, error mapping and adapters. Owner: F4. Only `client.ts` calls `fetch`.

```ts
import { createApiClient, isApiError } from '../api/index.ts';

// App shell (F9): one client, auth from src/auth (F5) implementing ApiAuth.
const api = createApiClient({ baseUrl: import.meta.env.VITE_API_BASE_URL, auth });

const me = await api.get('/me'); // typed body; throws ApiError
await api.patch('/me/prefs', { body: { theme: 'dark' } });
const page = await api.get('/stories', { params: { query: { district_id: '82', limit: 12 } } });
```

- `ApiError`: `status`, `code` (always known), `serverCode`, `ui` and `retryable` from
  `api/errors.yaml`, `fields` (422), `userMessage` (LText), `retryAfter`, `requestId`,
  `operation` (path template, safe to log).
- The client already retries (network, timeout, 429, 502–504; 2 retries), so TanStack Query
  should use `retry: false`.
- `adapters/image.ts`: `pictureView(image, {lang, maxWidth, slot, dpr})` for ui/ResponsiveImage.
- `adapters/ltext.ts`: `fromPlain`, `resolveLRich`, `isLText`, `hasEnglish`, `codePointLength`.
- `adapters/district.ts`: `isContentComing(core)` (CR-5: tagline null and no chapter content;
  render the content-coming state and never request the chapters).
- `pending.ts` (dev and demo builds, `VITE_SHOW_PENDING=1`): the client notes the mock
  server's `X-Demo-Pending` header; spread `pendingProps(obj, key, className)` on the element
  that renders a value to outline it when BRAC has not supplied it. Pass the object as the
  client returned it (mapped copies carry no marks). Compiled out of production builds.
- `generated/`: from the contract by `pnpm api:gen`; never edit by hand.
