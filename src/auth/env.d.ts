// Public build env read by src/auth (ARCHITECTURE §9). All optional; see docs/handoff/DEV-SETUP.md.
interface ImportMetaEnv {
  /** oidc (default) | cookie | mock */
  readonly VITE_AUTH_ADAPTER?: string;
  readonly VITE_OIDC_ISSUER?: string;
  /** Public PKCE client id (no secret). */
  readonly VITE_OIDC_CLIENT_ID?: string;
  /** Cookie adapter: the non-HttpOnly CSRF cookie's name. Default XSRF-TOKEN. */
  readonly VITE_AUTH_CSRF_COOKIE?: string;
}
