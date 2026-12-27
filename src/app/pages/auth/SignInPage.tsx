// /signin (ARCHITECTURE §4): one SSO action, never a password field. Mock builds add the
// persona picker.
import { PERSONAS, useAuth, useAuthState, type ReturnState } from '../../../auth/index.ts';
import { useLang } from '../../../i18n/index.ts';
import { useBootDone } from '../../shell/BootSkeleton.tsx';
import { Button } from '../../../ui/kit/Button.tsx';
import { Logo } from '../../../ui/kit/Logo.tsx';
import { t } from './strings.ts';
import styles from './SignIn.module.css';

// Build-time literal: the persona list is dropped from non-mock builds.
const MOCK_BUILD = import.meta.env.VITE_AUTH_ADAPTER === 'mock' || import.meta.env.MODE === 'test';

export function SignInPage({
  returnTo,
  noAccess = false,
}: {
  returnTo?: ReturnState;
  noAccess?: boolean;
}) {
  useBootDone();
  const auth = useAuth();
  const { error } = useAuthState();
  const lang = useLang();
  const rs = returnTo ?? { path: '/', scrollY: 0 };

  return (
    <main id="main" className={styles.page}>
      <Logo width={96} />
      <h1>{t('signin.title')}</h1>
      {noAccess ? (
        <section role="alert">
          <h2>{t('error.noAccess')}</h2>
          <p>{t('error.noAccessBody')}</p>
        </section>
      ) : error ? (
        <section role="alert">
          <h2>{t('error.unavailable')}</h2>
          <p>{t('error.unavailableBody')}</p>
        </section>
      ) : null}
      <Button kind="main" onClick={() => void auth.login({ returnTo: rs })}>
        {t('signin.sso')}
      </Button>
      {MOCK_BUILD && auth.kind === 'mock' ? (
        <section>
          <h2>{t('signin.mockHeading')}</h2>
          <ul>
            {PERSONAS.map((p) => (
              <li key={p.id}>
                <Button
                  kind="text"
                  onClick={() => void auth.login({ returnTo: rs, persona: p.id })}
                >
                  {lang === 'en' ? p.en : p.bn}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
