// React bindings for the auth session: one context, a snapshot hook and the RequireSession gate.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { AuthSession } from './session.ts';
import type { AuthSnapshot } from './types.ts';

const AuthContext = createContext<AuthSession | null>(null);

export function AuthRoot({ auth, children }: { auth: AuthSession; children: ReactNode }) {
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthSession {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth() outside <AuthRoot>');
  return auth;
}

export function useAuthState(): AuthSnapshot {
  const auth = useAuth();
  return useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot);
}

/**
 * For the SessionExpiredSheet (F8c/F9 draw it): whether the session has expired, and the one
 * action, which signs in again and comes back to the same place (draft and sheet included).
 */
export function useSessionExpired(): {
  expired: boolean;
  signInAgain: (extra?: { sheet?: string; draftId?: string }) => Promise<void>;
} {
  const auth = useAuth();
  const { status } = useAuthState();
  return {
    expired: status === 'expired',
    signInAgain: (extra) =>
      auth.login({
        returnTo: {
          path: window.location.pathname + window.location.search,
          scrollY: Math.round(window.scrollY),
          ...extra,
        },
      }),
  };
}

/**
 * Wraps every route except /signin and /auth/callback (§4). Signed out: starts the sign-in
 * redirect once, back to this path, unless the session ended by a sign-out (here or in another
 * tab) or failed to load. Expired: still renders (read-only mode; the SessionExpiredSheet and
 * Locked actions take over).
 */
export function RequireSession({
  children,
  fallback = null,
  path,
}: {
  children: ReactNode;
  fallback?: ReactNode;
  /** The path to come back to; default location.pathname + search. */
  path?: string;
}) {
  const auth = useAuth();
  const { status, error, signedOut } = useAuthState();
  const started = useRef(false);

  useEffect(() => {
    if (status !== 'signed-out' || error || signedOut || started.current) return;
    started.current = true;
    const p = path ?? window.location.pathname + window.location.search;
    void auth.login({ returnTo: { path: p, scrollY: Math.round(window.scrollY) } });
  }, [auth, status, error, signedOut, path]);

  return status === 'signed-in' || status === 'expired' ? children : fallback;
}
