// Every BRAC office of one district: by upazila, one type at a time, twenty rows to a page.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { atlasQueries, useApiClient, useAtlasIndex, type AtlasDistrict } from '../../api/index.ts';
import { bn, count } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { usePageChrome } from '../../lib/shell/index.ts';
import { useStage } from '../../ui/atlas/AtlasProvider.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { cx } from '../../ui/cx.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Chips } from '../../ui/kit/Choice.tsx';
import { Icon } from '../../ui/kit/Icon.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import { filterOffices, groupOffices, type Office } from './offices.ts';
import styles from './Offices.module.css';

const PAGE = 20;
const OTHER = 'অন্যান্য এলাকা';
/** Kept in the history entry, so that Back from an office finds the list as it was. */
interface Kept {
  type: string;
  text: string;
  limit: number;
}

export function OfficesPage() {
  const { slug = '' } = useParams();
  const all = useAtlasIndex();
  const d = all?.bySlug.get(slug);
  if (!all) return <p className="small">তালিকা আসছে</p>;
  if (!d) return <Title>এই নামে জেলা নেই</Title>;
  return <Offices key={d.id} d={d} />;
}

function Offices({ d }: { d: AtlasDistrict }) {
  const all = useAtlasIndex()!;
  const navigate = useNavigate();
  const { data, isError, refetch } = useQuery(atlasQueries.districtPoints(useApiClient(), d.id));
  const state = useLocation().state as Partial<Kept> | null;
  const kept: Kept = {
    type: state?.type ?? 'all',
    text: state?.text ?? '',
    limit: state?.limit ?? PAGE,
  };
  const keep = (next: Partial<Kept>) =>
    void navigate('.', { replace: true, preventScrollReset: true, state: { ...kept, ...next } });
  const [picked, setPicked] = useState<string>();

  const { type, text, limit } = kept;
  const found = useMemo(() => filterOffices(data?.items ?? [], type, text), [data, type, text]);
  const groups = groupOffices(found, limit, picked);
  const ids = useMemo(() => new Set(found.map((o) => o.id)), [found]);
  const names = new Map(all.atlas.point_types.map((t) => [t.id as string, t.name]));
  const listed = data ? found.length : type === 'all' ? d.point_total : d.points_by_type[type];
  const types = all.atlas.point_types.filter((t) => d.points_by_type[t.id]);

  const scene = useMemo<Scene>(
    () => ({
      only: [d.id],
      focus: d.id,
      quiet: true,
      dim: 0.03,
      haze: 0,
      base: 0.6,
      labels: 'none',
      points: (p) => p.district === d.id && (!data || ids.has(p.id)),
      ...(picked ? { pick: picked } : {}),
    }),
    [d.id, data, ids, picked],
  );
  useStage({
    size: 'band',
    scene,
    fit: [d.id],
    maxScale: 12,
    mode: 'tap',
    pad: () => ({ t: 4, b: 4 }),
    on: {
      points: true,
      tap: ({ point }) => {
        if (point && ids.has(point)) setPicked(point);
      },
    },
  });
  usePageChrome({ title: `${d.name}, কেন্দ্র`, up: href.district(d.slug) });

  return (
    <div className={styles.offices}>
      <Title>
        {d.name}: {count(listed ?? 0)} কেন্দ্র
      </Title>
      {d.point_total > PAGE ? (
        <label className={styles.filter}>
          <Icon name="search" size={20} />
          <span className="vh">কেন্দ্রের নাম, এলাকা বা কোড</span>
          <input
            type="text"
            inputMode="search"
            autoComplete="off"
            placeholder="কেন্দ্রের নাম, এলাকা বা কোড"
            value={text}
            onChange={(e) => keep({ text: e.target.value, limit: PAGE })}
          />
        </label>
      ) : null}
      {types.length > 1 ? (
        <Chips
          rail
          label="কেন্দ্রের ধরন"
          value={type}
          onChange={(t) => keep({ type: t, limit: PAGE })}
          options={[
            { id: 'all', label: 'সব' },
            ...types.map((t) => ({
              id: t.id,
              label: `${t.name} ${bn(d.points_by_type[t.id]!)}`,
            })),
          ]}
        />
      ) : null}
      {isError ? (
        <>
          <p>তালিকা আসেনি।</p>
          <Button kind="text" onClick={() => void refetch()}>
            আবার চেষ্টা করুন
          </Button>
        </>
      ) : !data ? (
        <p className="small">তালিকা আসছে</p>
      ) : !found.length ? (
        <p className={styles.none}>এই নামে কেন্দ্র নেই।</p>
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.area} aria-label={g.area || OTHER}>
              <h2>
                {g.area || OTHER} <small>{count(g.total)}</small>
              </h2>
              <ul>
                {g.rows.map((o) => (
                  <li key={o.id}>
                    <Row
                      o={o}
                      type={type === 'all' ? names.get(o.type) : undefined}
                      picked={o.id === picked}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {found.length > limit ? (
            <Button wide onClick={() => keep({ limit: limit + PAGE })}>
              আরও {count(Math.min(PAGE, found.length - limit))} দেখুন
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The heading above says the area, a filter says the type: the second line only adds to them. */
function Row({ o, type, picked }: { o: Office; type: string | undefined; picked: boolean }) {
  const more = [
    type,
    o.area ? '' : o.upazila,
    o.position === 'approximate' ? 'অবস্থান আনুমানিক' : '',
    o.position === 'unknown' ? 'অবস্থান জানা নেই' : '',
  ].filter(Boolean);
  return (
    <Link to={href.office(o.id)} className={cx(styles.row, picked && styles.picked)}>
      <span>
        <b lang="en">{o.name}</b>
        {more.length ? <small>{more.join(', ')}</small> : null}
      </span>
      <Icon name="right" size={20} />
    </Link>
  );
}
