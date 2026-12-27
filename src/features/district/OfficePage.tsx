// One office: where it is, how to get there, and how far its position can be trusted.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useParams } from 'react-router';
import { atlasQueries, useApiClient, useAtlasIndex, useMyDistrict } from '../../api/index.ts';
import { href } from '../../lib/paths/index.ts';
import { remember } from '../../lib/recent.ts';
import { usePageChrome } from '../../lib/shell/index.ts';
import { useLayers, useStage, type StageSpec } from '../../ui/atlas/AtlasProvider.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import styles from './Offices.module.css';

export function OfficePage() {
  const { id = '' } = useParams();
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const { data: o, isError, refetch } = useQuery(atlasQueries.point(useApiClient(), id));
  const d = o && all?.byId.get(o.district_id);
  const placed = !!o && o.position !== 'unknown';

  const scene = useMemo<Scene>(
    () => ({
      only: d ? [d.id] : [],
      dim: 0.2,
      soft: 0.45,
      haze: 0,
      base: 1,
      labels: 'named',
      named: d ? [d.id] : [],
      ...(placed ? { pick: o.id } : {}),
    }),
    [d, o, placed],
  );
  useLayers('base', 'travel');
  const fit: StageSpec['fit'] = placed
    ? { box: [o.x - 11, o.y - 11, o.x + 11, o.y + 11] }
    : d
      ? [d.id]
      : 'country';
  useStage({ size: 'band', scene, fit, maxScale: 16, mode: 'tap' });
  usePageChrome({ title: o?.name, up: d ? href.offices(d.slug) : undefined });
  useEffect(() => {
    if (o) remember({ to: href.office(o.id), name: o.name });
  }, [o]);

  if (isError)
    return (
      <>
        <Title>কেন্দ্রটি পাওয়া যায়নি</Title>
        <Button kind="text" onClick={() => void refetch()}>
          আবার চেষ্টা করুন
        </Button>
      </>
    );
  if (!o || !d || !all) return <p className="small">কেন্দ্রের তথ্য আসছে</p>;

  const type = all.atlas.point_types.find((t) => t.id === o.type)?.name ?? '';
  const from = mine?.slug;
  const facts: [string, string][] = [
    ['ঠিকানা', o.address ?? 'তথ্য আসছে'],
    ['এলাকা', o.area ?? (o.upazila || 'তথ্য আসছে')],
    ['জেলা', d.name],
    ...(o.code ? ([['কোড', o.code]] as [string, string][]) : []),
  ];
  return (
    <div className={styles.office}>
      <Title>
        <span lang="en">{o.name}</span>
      </Title>
      <p className="small">{type}</p>
      <dl className={styles.facts}>
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {o.position === 'exact' ? (
        <Button kind="main" wide to={href.route(from, `o-${o.id}`)}>
          পথ দেখুন
        </Button>
      ) : o.position === 'approximate' ? (
        <>
          <p className={styles.note}>অবস্থান আনুমানিক, তাই ঠিক জায়গার পথ দেখানো হচ্ছে না।</p>
          <Button kind="main" wide to={href.route(from, `o-${o.id}`)}>
            জেলা শহরের পথ দেখুন
          </Button>
        </>
      ) : (
        <p className={styles.note}>এই কেন্দ্রের অবস্থান এখনো জানা নেই।</p>
      )}
      <div className={styles.links}>
        {o.position === 'exact' ? (
          <Button
            kind="text"
            to={`https://www.google.com/maps/search/?api=1&query=${o.lat}%2C${o.lon}`}
          >
            গুগল ম্যাপে খুলুন
          </Button>
        ) : null}
        <Button kind="text" to={href.district(d.slug)}>
          {d.name} জেলা
        </Button>
        <Button kind="text" to={href.contribute(d.slug)}>
          ভুল আছে? জানান
        </Button>
      </div>
    </div>
  );
}
