// Public auth config from the build env (ARCHITECTURE §9: only public values reach the bundle).
import type { AuthKind } from './types.ts';

export interface AuthConfig {
  kind: AuthKind;
  /** The app's origin, e.g. "https://directory.brac.net". */
  origin: string;
  oidc: { issuer: string; clientId: string; scope: string };
  cookie: { loginPath: string; logoutPath: string; csrfCookie: string };
}

export interface AuthEnv {
  VITE_AUTH_ADAPTER?: string | undefined;
  VITE_OIDC_ISSUER?: string | undefined;
  VITE_OIDC_CLIENT_ID?: string | undefined;
  VITE_AUTH_CSRF_COOKIE?: string | undefined;
}

export const CALLBACK_PATH = '/auth/callback';
export const SIGNIN_PATH = '/signin';
export const OIDC_SCOPE = 'openid profile email offline_access';

export function parseKind(value: string | undefined): AuthKind {
  return value === 'cookie' || value === 'mock' ? value : 'oidc';
}

export function authConfig(env: AuthEnv, origin: string): AuthConfig {
  return {
    kind: parseKind(env.VITE_AUTH_ADAPTER),
    origin,
    oidc: {
      issuer: env.VITE_OIDC_ISSUER ?? '',
      clientId: env.VITE_OIDC_CLIENT_ID ?? '',
      scope: OIDC_SCOPE,
    },
    cookie: {
      loginPath: '/auth/login',
      logoutPath: '/auth/logout',
      csrfCookie: env.VITE_AUTH_CSRF_COOKIE || 'XSRF-TOKEN',
    },
  };
}
