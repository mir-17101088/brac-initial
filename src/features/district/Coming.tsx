// A district whose text BRAC hasn't sent yet: what sets it apart, where its offices are, and a way
// to help. No list of gaps.
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { atlasQueries, useApiClient, type AtlasDistrict } from '../../api/index.ts';
import { bn } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { busiest } from './offices.ts';
import { TypeRows } from './TypeRows.tsx';
import styles from './District.module.css';

export function Coming({
  d,
  facts,
  children,
}: {
  d: AtlasDistrict;
  facts: readonly string[];
  children: ReactNode;
}) {
  const { data } = useQuery(atlasQueries.districtPoints(useApiClient(), d.id));
  const { top, rest } = busiest(data?.items ?? [], d.name);
  return (
    <div className={styles.group}>
      {facts.length ? (
        <section aria-labelledby="know">
          <h2 id="know">জানেন কি?</h2>
          <ul className={styles.know}>
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {top.length ? (
        <section aria-labelledby="where">
          <h2 id="where">কোথায় কয়টি কেন্দ্র</h2>
          <ul className={styles.areas}>
            {top.map((x) => (
              <li key={x.area}>
                <span>{x.area}</span>
                <i aria-hidden="true">
                  <i style={{ width: `${(x.n / top[0]!.n) * 100}%` }} />
                </i>
                <b>{bn(x.n)}</b>
              </li>
            ))}
          </ul>
          {rest ? <p className="small">বাকি {bn(rest)}টি জেলার অন্য জায়গায়।</p> : null}
        </section>
      ) : null}
      <section aria-labelledby="here">
        <h2 id="here">ব্র্যাক এই জেলায়</h2>
        <TypeRows d={d} />
      </section>
      <section>{children}</section>
      <section>
        <p>এই জেলার তথ্য আসছে। আপনি কিছু জানলে আমাদের জানান।</p>
        <Button kind="text" to={href.contribute(d.slug)}>
          তথ্য জানান
        </Button>
      </section>
      {d.picture ? (
        <p className="small">{`${d.picture.sample ? 'নমুনা ছবি' : 'ছবি'}: ${d.picture.credit}`}</p>
      ) : null}
    </div>
  );
}
