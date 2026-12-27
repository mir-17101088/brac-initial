// Every route except /signin and /auth/callback (ARCHITECTURE §4): a session, then GET /me,
// then `auth.identify(me.user.id)` (a different user on this device purges first), then the
// permissions and the account's prefs. If the session runs out, a notice sits over the open page.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { isApiError } from '../../api/errors.ts';
import { meQuery } from '../../api/shared-queries.ts';
import { RequireSession, useAuthState, useSessionExpired } from '../../auth/index.ts';
import { PermissionsRoot } from '../../permissions/index.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { SignInPage } from '../pages/auth/index.ts';
import { ErrorPage } from '../pages/errors/ErrorPage.tsx';
import { useServices } from '../services.tsx';
import { BootSkeleton } from './BootSkeleton.tsx';
import styles from './SessionLayout.module.css';

export function SessionLayout() {
  const location = useLocation();
  return (
    <>
      <RequireSession fallback={<SessionFallback />} path={location.pathname + location.search}>
        <MeGate>
          <Outlet />
        </MeGate>
      </RequireSession>
      <Expired />
    </>
  );
}

/** Loading, or signed out here (a sign-out, a failed callback): the sign-in page. */
function SessionFallback() {
  const { status, error, signedOut } = useAuthState();
  const location = useLocation();
  if (status === 'signed-out' && (error || signedOut)) {
    return <SignInPage returnTo={{ path: location.pathname + location.search, scrollY: 0 }} />;
  }
  return <BootSkeleton />;
}

function MeGate({ children }: { children: ReactNode }) {
  const { auth, api, prefsSync } = useServices();
  const { status } = useAuthState();
  const me = useQuery({ ...meQuery(api), enabled: status === 'signed-in' || status === 'expired' });
  const data = me.data;
  const userId = data?.user.id;
  const [identified, setIdentified] = useState<string | null>(null);

  // Before any user data renders: the cookie adapter can't see `sub`, so this is where a
  // different user on a shared phone is caught (and the last user's caches purged).
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void auth.identify(userId).then(
      () => live && setIdentified(userId),
      () => live && setIdentified(userId),
    );
    return () => {
      live = false;
    };
  }, [auth, userId]);

  const ready = !!data && identified === data.user.id;
  const prefs = ready ? data.prefs : undefined;
  useEffect(() => {
    if (prefs) prefsSync.setServer(prefs);
  }, [prefs, prefsSync]);

  if (ready) return <PermissionsRoot me={data}>{children}</PermissionsRoot>;
  if (me.error && !data) {
    if (isApiError(me.error) && me.error.code === 'account_not_permitted') {
      return <SignInPage noAccess />;
    }
    return (
      <main id="main" tabIndex={-1}>
        <ErrorPage
          title="আপনার অ্যাকাউন্টের তথ্য লোড করা যায়নি"
          body="ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।"
        >
          <Button kind="main" disabled={me.isFetching} onClick={() => void me.refetch()}>
            আবার চেষ্টা করুন
          </Button>
        </ErrorPage>
      </main>
    );
  }
  return <BootSkeleton />;
}

/** The session ran out while a page was open: the page stays, and one button signs in again. */
function Expired() {
  const { expired, signInAgain } = useSessionExpired();
  const [busy, setBusy] = useState(false);
  if (!expired) return null;
  return (
    <div className={styles.expired} role="alertdialog" aria-labelledby="expired">
      <p id="expired">সেশনের সময় শেষ। আবার সাইন ইন করলে এই পাতাতেই ফিরবেন।</p>
      <Button
        kind="main"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          signInAgain().catch(() => setBusy(false));
        }}
      >
        সাইন ইন করুন
      </Button>
    </div>
  );
}
