import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuthRoot,
  createAuthSession,
  type AuthKind,
  type AuthProvider,
  type AuthSession,
  type LoginOptions,
  type Session,
} from '../../../auth/index.ts';
import { setLang } from '../../../i18n/index.ts';
import { AuthCallbackPage, SignInPage } from './index.ts';

afterEach(cleanup);

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

/** A scripted adapter (src/auth's test helpers stay inside src/auth). */
function makeAuth(opts: { kind?: AuthKind; init?: () => Promise<Session | null> } = {}) {
  const login = vi.fn<(opts?: LoginOptions) => Promise<void>>(() => Promise.resolve());
  const provider: AuthProvider = {
    kind: opts.kind ?? 'oidc',
    credentials: 'same-origin',
    init: opts.init ?? (() => Promise.resolve({ sub: 'user-1', expiresAt: 1 })),
    login,
    logout: () => Promise.resolve(),
    getAccessToken: () => Promise.resolve('tok'),
    renew: () => Promise.resolve(null),
    onSessionExpired: () => () => undefined,
    clearLocal: () => Promise.resolve(),
  };
  const auth = createAuthSession({
    kind: provider.kind,
    load: () => Promise.resolve(provider),
    channel: { onmessage: null, postMessage: () => undefined, close: () => undefined },
    navigate: () => undefined,
  });
  return { auth, login };
}

const settle = (auth: AuthSession) => act(async () => void (await auth.ready));

function Probe() {
  const loc = useLocation();
  const type = useNavigationType();
  return (
    <output data-testid="probe">
      {`${type} ${loc.pathname}${loc.search} ${JSON.stringify(loc.state)}`}
    </output>
  );
}

function callbackApp(auth: AuthSession, strict = false) {
  const tree = (
    <MemoryRouter initialEntries={['/auth/callback?code=abc&state=xyz']}>
      <AuthRoot auth={auth}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="*" element={<Probe />} />
        </Routes>
      </AuthRoot>
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

const probe = () => screen.getByTestId('probe').textContent;

/** Clicks and lets the session's async login reach the adapter. */
const click = (el: HTMLElement) =>
  act(async () => {
    fireEvent.click(el);
    await Promise.resolve();
  });

describe('SignInPage', () => {
  const page = (auth: AuthSession, node: ReactNode = <SignInPage />) =>
    render(<AuthRoot auth={auth}>{node}</AuthRoot>);

  it('one SSO action, never a password field', async () => {
    const { auth, login } = makeAuth({ init: () => Promise.resolve(null) });
    const { container } = page(auth);
    await settle(auth);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('সাইন ইন');
    expect(container.querySelector('input')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    await click(screen.getByRole('button', { name: 'ব্র্যাক অ্যাকাউন্ট দিয়ে সাইন ইন করুন' }));
    expect(login).toHaveBeenCalledWith({ returnTo: { path: '/', scrollY: 0 } });
  });

  it('signs in back to the given return state', async () => {
    const { auth, login } = makeAuth({ init: () => Promise.resolve(null) });
    const returnTo = { path: '/district/rajbari', scrollY: 200, draftId: 'd1' };
    page(auth, <SignInPage returnTo={returnTo} />);
    await settle(auth);
    await click(screen.getByRole('button'));
    expect(login).toHaveBeenCalledWith({ returnTo });
  });

  it('no access (403 account_not_permitted): the contact line', async () => {
    const { auth } = makeAuth();
    page(auth, <SignInPage noAccess />);
    await settle(auth);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('এই অ্যাকাউন্টে ডিরেক্টরি ব্যবহারের অনুমতি নেই');
    expect(alert.textContent).toContain('জেলা সমন্বয়কের');
  });

  it('callback or load failure: "not available right now"', async () => {
    const { auth } = makeAuth({ init: () => Promise.reject(new Error('bad state')) });
    page(auth);
    await settle(auth);
    expect(screen.getByRole('alert').textContent).toContain('সাইন ইন সেবা এখন পাওয়া যাচ্ছে না');
  });

  it('the persona picker appears only with the mock adapter', async () => {
    const oidc = makeAuth({ init: () => Promise.resolve(null) });
    page(oidc.auth);
    await settle(oidc.auth);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    cleanup();

    const mock = makeAuth({ kind: 'mock', init: () => Promise.resolve(null) });
    page(mock.auth);
    await settle(mock.auth);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'ডেমো: একজন ব্যবহারকারী বেছে নিন',
    );
    const personas = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(personas).toEqual([
      'কর্মী',
      'জেলা সম্পাদক (রাজবাড়ী)',
      'মডারেটর',
      'অ্যাডমিন',
      'অনুমতি নেই',
    ]);
    await click(screen.getByRole('button', { name: 'মডারেটর' }));
    expect(mock.login).toHaveBeenCalledWith({
      returnTo: { path: '/', scrollY: 0 },
      persona: 'moderator',
    });
  });

  it('persona labels follow the UI language', async () => {
    await act(() => setLang('en'));
    try {
      const { auth } = makeAuth({ kind: 'mock', init: () => Promise.resolve(null) });
      page(auth);
      await settle(auth);
      expect(screen.getByRole('button', { name: 'District editor (Rajbari)' })).toBeTruthy();
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in');
    } finally {
      await act(() => setLang('bn'));
    }
  });
});

describe('AuthCallbackPage', () => {
  const returnTo = { path: '/district/rajbari?tab=offices', scrollY: 640, sheet: 'contribute' };
  const withReturn = () => Promise.resolve<Session | null>({ sub: 'u', expiresAt: 1, returnTo });

  it('while the callback is handled: a busy page', () => {
    const { auth } = makeAuth({ init: () => new Promise<Session | null>(() => undefined) });
    callbackApp(auth);
    const main = screen.getByRole('main');
    expect(main.getAttribute('aria-busy')).toBe('true');
    expect(main.textContent).toContain('সাইন ইন হচ্ছে');
  });

  it('puts the user back: path, query and restore state, replacing the callback entry', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    const { auth } = makeAuth({ init: withReturn });
    callbackApp(auth);
    await settle(auth);
    expect(probe()).toBe(
      `REPLACE /district/rajbari?tab=offices ${JSON.stringify({ restore: returnTo })}`,
    );
    expect(raf).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
    expect(auth.getSnapshot().returnTo).toBeNull();
  });

  it('no return state: home, no scroll', async () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const { auth } = makeAuth();
    callbackApp(auth);
    await settle(auth);
    expect(probe()).toBe('REPLACE / null');
    expect(raf).not.toHaveBeenCalled();
  });

  it('mounted after sign-in under StrictMode: navigates once, to the return path', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
    const { auth } = makeAuth({ init: withReturn });
    await auth.ready; // the shell may wait for init before it renders the router
    callbackApp(auth, true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(probe()).toBe(
      `REPLACE /district/rajbari?tab=offices ${JSON.stringify({ restore: returnTo })}`,
    );
  });

  it('failure: the error and one retry that signs in to home', async () => {
    const { auth, login } = makeAuth({ init: () => Promise.reject(new Error('state mismatch')) });
    callbackApp(auth);
    await settle(auth);
    expect(screen.getByRole('alert').textContent).toContain('সাইন ইন সেবা এখন পাওয়া যাচ্ছে না');
    await click(screen.getByRole('button', { name: 'আবার চেষ্টা করুন' }));
    expect(login).toHaveBeenCalledWith({ returnTo: { path: '/', scrollY: 0 } });
  });
});
