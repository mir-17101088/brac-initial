// Build env read by the browser mock worker (mocks/browser.ts). Dev and demo builds only;
// the syntax is in mocks/core/inject.ts. See docs/handoff/DEV-SETUP.md (Mock API).
interface ImportMetaEnv {
  /** "800", "300-1500", "real" or "0". */
  readonly VITE_MOCK_DELAY?: string;
  /** Failure rules: "GET /districts/*\/chapters/brac=503x2; /me=network". */
  readonly VITE_MOCK_FAIL?: string;
  /** 0–1: share of API requests that fail with 503 at random. */
  readonly VITE_MOCK_FAIL_RATE?: string;
}
