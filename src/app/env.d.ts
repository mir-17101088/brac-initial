// Public build env read by the app shell (ARCHITECTURE §9). See docs/handoff/DEV-SETUP.md.
interface ImportMetaEnv {
  /** "mock": answer /api/v1 from the in-browser mock API (dev and demo builds only). */
  readonly VITE_API_MODE?: string;
  /** The API base, default "/api/v1" (same origin). */
  readonly VITE_API_BASE_URL?: string;
}
