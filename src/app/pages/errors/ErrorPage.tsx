// Page-level errors: not found, not allowed, offline and "something broke".
import type { ReactNode } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { href } from '../../../lib/paths/index.ts';
import { Button } from '../../../ui/kit/Button.tsx';
import { useBootDone } from '../../shell/BootSkeleton.tsx';
import styles from './ErrorPage.module.css';

export function ErrorPage({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  useBootDone();
  return (
    <section className={styles.page}>
      <h1 tabIndex={-1}>{title}</h1>
      {body ? <p>{body}</p> : null}
      {children ? <div className={styles.actions}>{children}</div> : null}
    </section>
  );
}

const home = (
  <Button kind="main" to={href.home()}>
    হোমে ফিরুন
  </Button>
);

export const NotFoundPage = () => (
  <ErrorPage title="পাতাটি পাওয়া যায়নি" body="ঠিকানাটি বদলে গেছে, অথবা ভুল লেখা হয়েছে।">
    {home}
  </ErrorPage>
);

/** A lazy page that failed to download (offline, or removed by a new version). */
export function isChunkLoadError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  return /dynamically imported module|Importing a module script failed|Failed to fetch|Loading chunk/i.test(
    msg,
  );
}

/** errorElement for every route and the root. */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  if (isRouteErrorResponse(error) && error.status === 403)
    return <ErrorPage title="এই অংশ দেখার অনুমতি আপনার নেই">{home}</ErrorPage>;
  const offline = isChunkLoadError(error);
  return (
    <ErrorPage
      title={offline ? 'পাতাটি নামানো যায়নি' : 'কিছু একটা ভুল হয়েছে'}
      body={offline ? 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।' : 'একটু পরে আবার চেষ্টা করুন।'}
    >
      <Button onClick={() => window.location.reload()}>আবার চেষ্টা করুন</Button>
      {home}
    </ErrorPage>
  );
}
