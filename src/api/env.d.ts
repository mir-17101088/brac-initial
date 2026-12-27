// Public build env read by src/api (ARCHITECTURE §9). All optional; see docs/handoff/DEV-SETUP.md.
// src/auth types its own variables in src/auth/env.d.ts; the two interfaces merge.
interface ImportMetaEnv {
  /**
   * "1" in dev and demo builds only: outline the values BRAC has not supplied yet, from the
   * mock server's X-Demo-Pending header (API-CONTRACT §11, CR-5). Never set in production.
   */
  readonly VITE_SHOW_PENDING?: string;
}
