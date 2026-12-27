import { useMemo } from 'react';
import type { AtlasDistrict } from '../../api/index.ts';
import { bn, normalizeInput } from '../../lib/format/index.ts';
import { StillMap } from '../../ui/atlas/StillMap.tsx';
import type { View } from '../../ui/atlas/types.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Fold } from '../../ui/kit/Fold.tsx';
import type { Guide } from './DistrictPage.tsx';
import { TypeRows } from './TypeRows.tsx';
import styles from './District.module.css';

interface BracProps {
  d: AtlasDistrict;
  g: Guide;
  /** The stage beside the page shows the map, so no second one is drawn here. */
  wide: boolean;
}

export function Brac({ d, g, wide }: BracProps) {
  // BRAC gives women and men as two shares of the same people: one bar says that better.
  const share = (word: string) =>
    g.glance?.find((x) => x.label.endsWith(word) && x.value.endsWith('%'));
  const [women, men] = [share('নারী'), share('পুরুষ')];
  const facts = g.glance?.filter((x) => x !== women && x !== men);
  const view = useMemo<View>(
    () => ({
      fit: [d.id],
      pad: { t: 14, b: 14, l: 14, r: 14 },
      scene: {
        only: [d.id],
        focus: d.id,
        quiet: true,
        labels: 'upazila',
        dim: 0.04,
        haze: 0,
        base: 0.8,
        points: (p) => p.district === d.id,
      },
    }),
    [d.id],
  );
  return (
    <>
      {facts?.length ? (
        <>
          <h3>একনজরে ব্র্যাক</h3>
          <dl className={styles.facts}>
            {facts.map((x) => (
              <div key={x.label}>
                <dt>{x.label}</dt>
                <dd className="big">{x.value}</dd>
              </div>
            ))}
          </dl>
          {women && men ? (
            <div className={styles.split}>
              <p className={styles.whose}>অংশগ্রহণকারীদের মধ্যে</p>
              <p>
                <span>
                  নারী <b>{women.value}</b>
                </span>
                <span>
                  পুরুষ <b>{men.value}</b>
                </span>
              </p>
              <i aria-hidden="true">
                <i style={{ width: normalizeInput(women.value) }} />
              </i>
            </div>
          ) : null}
          {g.glance_note ? <p className="small">{g.glance_note}</p> : null}
        </>
      ) : (
        <p className="small">একনজরে ব্র্যাক: তথ্য আসছে</p>
      )}

      <h3>{bn(d.point_total)}টি কেন্দ্র কোথায়</h3>
      {wide ? null : <StillMap view={view} className={styles.plate} />}
      <TypeRows d={d} />

      {g.programmes.length ? (
        <>
          <h3>কর্মসূচি</h3>
          <div>
            {g.programmes.map((p) => (
              <Fold key={p.name} title={p.name}>
                {p.text ?? 'তথ্য আসছে'}
              </Fold>
            ))}
          </div>
          {g.programmes_note ? <p className="small">{g.programmes_note}</p> : null}
        </>
      ) : null}

      {g.award ? (
        <>
          <h3>সেরা কর্মী {bn(g.award.year).replace(',', '')}</h3>
          <p className={styles.award}>
            <b>{g.award.name}</b>
            {g.award.role}
            <br />
            ব্র্যাকে {bn(g.award.years_at_brac)} বছর
          </p>
        </>
      ) : null}

      {g.reports.length ? (
        <>
          <h3>প্রতিবেদন</h3>
          <div className={styles.rows}>
            {g.reports.map((r) => (
              <p key={r.title}>
                <span>{r.title}</span>
                {r.url ? (
                  <Button kind="text" to={r.url}>
                    পিডিএফ
                  </Button>
                ) : (
                  <span className="small">পিডিএফ আসছে</span>
                )}
              </p>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
