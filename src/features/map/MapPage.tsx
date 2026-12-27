// The country map in three ways: one service at a time, one landscape at a time, or what is near
// a place. A tap selects; only the button in the panel opens a page.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  adminAreasQuery,
  atlasQueries,
  useApiClient,
  useAtlasIndex,
  useMyDistrict,
  type AtlasDistrict,
} from '../../api/index.ts';
import { bn, count } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { KM_PER_UNIT, toMapUnits } from '../../lib/travel/index.ts';
import { useAtlas, useLayers, useStage, type StageSpec } from '../../ui/atlas/AtlasProvider.tsx';
import { MapButtons } from '../../ui/atlas/MapButtons.tsx';
import { MapCredit } from '../../ui/atlas/MapCredit.tsx';
import { readDetail } from '../../ui/atlas/detail.ts';
import { inside } from '../../ui/atlas/geometry.ts';
import { Shape } from '../../ui/atlas/Shape.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { usePeek } from '../../ui/atlas/usePeek.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Chips, Segments } from '../../ui/kit/Choice.tsx';
import { Icon } from '../../ui/kit/Icon.tsx';
import { around, type Spot } from './near.ts';
import styles from './Map.module.css';

type Way = 'offices' | 'land' | 'near';
const REACH = ['5', '10', '25'] as const;

export function MapPage() {
  const { show, id } = useParams();
  const navigate = useNavigate();
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const { engine, lit } = useAtlas();
  const [panel, peek] = usePeek();
  useLayers('base', 'travel');
  const land = all?.atlas.landscapes.find((l) => l.id === show);
  const way: Way = show === 'near' ? 'near' : land ? 'land' : 'offices';
  const type =
    way === 'offices' && all?.atlas.point_types.some((t) => t.id === show) ? show : undefined;

  // What is picked lives in the history entry, so that Back from its page finds it again.
  const kept = useLocation().state as { district?: string; point?: string } | null;
  const linked = show === 'd' ? all?.bySlug.get(id ?? '')?.id : undefined;
  const district = all?.byId.get(kept?.district ?? (kept ? '' : (linked ?? '')));
  const point = kept?.point;
  const pick = (next: { district?: string; point?: string }) =>
    void navigate('.', { replace: true, preventScrollReset: true, state: next });

  const [spot, setSpot] = useState<(Spot & { district: string | null }) | null>(null);
  const round = useSurroundings(spot);
  const [reach, setReach] = useState<(typeof REACH)[number]>('10');
  const [where, setWhere] = useState<'' | 'asking' | 'refused'>('');
  const near = useMemo(
    () => (spot && engine && lit ? around(engine.model.points, spot, Number(reach)) : []),
    [spot, reach, engine, lit],
  );
  const within = useMemo(() => new Set(near.map((n) => n.point.id)), [near]);

  const areas = useMemo(
    () =>
      all?.atlas.divisions.map((v) => {
        const ds = v.district_ids.map((x) => all.byId.get(x)!);
        const mid = (i: 0 | 1) => ds.reduce((n, d) => n + d.label[i]!, 0) / ds.length;
        return { name: v.name, x: mid(0), y: mid(1) };
      }) ?? [],
    [all],
  );
  const scene = useMemo<Scene>(() => {
    const chosen = district ? { warm: [district.id], named: [district.id] } : {};
    const base: Scene = {
      labels: 'district',
      base: 0.35,
      close: 1,
      ...chosen,
      ...(point ? { pick: point } : {}),
    };
    if (way === 'near')
      return spot
        ? {
            ...base,
            base: 1,
            dim: 0.12,
            labels: 'none',
            places: round.places,
            points: (p) => within.has(p.id),
            ring: { ...spot, r: Number(reach) / KM_PER_UNIT },
            pins: [{ ...spot, kind: 'guess' }],
          }
        : { ...base, areas };
    if (land)
      return {
        ...base,
        only: land.district_ids,
        named: [...land.district_ids],
        dim: 0.05,
        soft: 0.8,
      };
    if (type) return { ...base, points: (p) => p.type === type, dim: 0.05, areas };
    return { ...base, areas };
  }, [way, spot, reach, within, round.places, land, type, district, point, areas]);

  const fit: StageSpec['fit'] = district
    ? [district.id]
    : way === 'near' && spot
      ? {
          box: [
            spot.x - Number(reach) / KM_PER_UNIT,
            spot.y - Number(reach) / KM_PER_UNIT,
            spot.x + Number(reach) / KM_PER_UNIT,
            spot.y + Number(reach) / KM_PER_UNIT,
          ],
        }
      : land?.district_ids.length
        ? land.district_ids
        : 'country';
  useStage({
    size: 'full',
    peek,
    scene,
    fit,
    // A picked district stays among its neighbours instead of filling the screen.
    pad: (w, h) =>
      district ? { l: w * 0.16, r: w * 0.16, t: h * 0.14, b: h * 0.14 } : { t: 4, b: 4 },
    maxScale: district ? 3.6 : 8,
    mode: 'full',
    on: {
      points: way !== 'near',
      tap: ({ district: d, point: p, x, y }) => {
        if (way === 'near') return setSpot({ x, y, district: d });
        // Single lights can be told apart when few are shown or the map is close.
        const few =
          !!type && (all?.atlas.point_types.find((t) => t.id === type)?.count ?? 999) < 150;
        if (p && (few || (engine?.scale ?? 0) > 5)) return pick({ point: p });
        if (d) pick({ district: d });
      },
    },
  });

  const locate = () => {
    if (!navigator.geolocation) return setWhere('refused');
    setWhere('asking');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const [x, y] = toMapUnits(coords.latitude, coords.longitude);
        const ctx = document.createElement('canvas').getContext('2d');
        const here = ctx && engine?.model.districtAt(ctx, x, y, 6);
        if (!here) return setWhere('refused'); // outside the country
        setWhere('');
        setSpot({ x, y, district: here.id });
      },
      () => setWhere('refused'),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const help = () => {
    if (!all) return 'মানচিত্র আসছে';
    if (land)
      return land.source
        ? `${count(land.district_ids.length)} জেলা। সূত্র: ${land.source}`
        : `${land.name}: জেলার তালিকা আসছে।`;
    const t = all.atlas.point_types.find((x) => x.id === type);
    return t
      ? `সারা দেশে ${count(t.count)} ${t.name}। কোনো আলোয় বা জেলায় চাপ দিন।`
      : 'কোনো জেলায় চাপ দিন।';
  };

  return (
    <div className={styles.map}>
      <MapButtons />
      <MapCredit />
      <h1 className="vh">মানচিত্র</h1>
      <div ref={panel}>
        {district ? (
          <Picked
            key={district.id}
            d={district}
            division={all?.division.get(district.division_id)}
            from={mine}
            onClose={() => pick({})}
          />
        ) : point ? (
          <PickedOffice key={point} id={point} onClose={() => pick({})} />
        ) : (
          <>
            {way === 'near' ? (
              <Near spot={!!spot} place={round.name} where={where} reach={reach} near={near} />
            ) : (
              <p className={styles.help}>{help()}</p>
            )}
            <Segments
              label="মানচিত্রে কী দেখবেন"
              value={way}
              onChange={(w) =>
                void navigate(href.map(w === 'near' ? 'near' : w === 'land' ? 'haor' : undefined), {
                  replace: true,
                  state: {},
                })
              }
              options={[
                { id: 'offices', label: 'কেন্দ্র' },
                { id: 'land', label: 'ভূপ্রকৃতি' },
                { id: 'near', label: 'কাছে কী আছে' },
              ]}
            />
            <div className={styles.chips}>
              {way === 'offices' ? (
                <Chips
                  rail
                  label="কেন্দ্রের ধরন"
                  value={type ?? 'all'}
                  onChange={(t) =>
                    void navigate(href.map(t === 'all' ? undefined : t), {
                      replace: true,
                      state: {},
                    })
                  }
                  options={[
                    { id: 'all', label: 'সব' },
                    ...(all?.atlas.point_types ?? [])
                      .filter((t) => t.id !== 'other')
                      .map((t) => ({ id: t.id, label: t.name })),
                  ]}
                />
              ) : way === 'land' ? (
                <Chips
                  rail
                  label="ভূপ্রকৃতি"
                  value={land?.id ?? null}
                  onChange={(l) => void navigate(href.map(l), { replace: true, state: {} })}
                  options={(all?.atlas.landscapes ?? []).map((l) => ({ id: l.id, label: l.name }))}
                />
              ) : (
                <div className={styles.reach}>
                  <Chips
                    label="পরিধি"
                    value={reach}
                    onChange={setReach}
                    options={REACH.map((r) => ({ id: r, label: `${bn(Number(r))} কিমি` }))}
                  />
                  <button type="button" onClick={locate}>
                    <Icon name="locate" size={20} />
                    আমার অবস্থান
                  </button>
                </div>
              )}
            </div>
            {way === 'offices' && all ? (
              <Unknown
                total={all.atlas.service_point_total}
                drawn={lit ? (engine?.model.points.length ?? 0) : undefined}
              />
            ) : null}
          </>
        )}
      </div>
      {way === 'land' && land && !district ? (
        <Landscape text={land.text} ids={land.district_ids} />
      ) : null}
    </div>
  );
}

function Picked({
  d,
  division,
  from,
  onClose,
}: {
  d: AtlasDistrict;
  division: string | undefined;
  from: AtlasDistrict | undefined;
  onClose: () => void;
}) {
  return (
    <div className={styles.picked}>
      <div className={styles.head}>
        <Shape mark={d.mark} size={52} on />
        <div aria-live="polite">
          <h2>{d.name}</h2>
          <p className="small">
            {count(d.point_total)} কেন্দ্র, {division} বিভাগ
          </p>
        </div>
        <button type="button" aria-label="বাছাই তুলে দিন" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className={styles.acts}>
        <Button kind="main" to={href.district(d.slug)}>
          জেলার পাতা খুলুন
        </Button>
        <Button
          icon="route"
          to={from && from.id !== d.id ? href.route(from.slug, d.slug) : href.route(d.slug)}
        >
          পথ
        </Button>
      </div>
    </div>
  );
}

function PickedOffice({ id, onClose }: { id: string; onClose: () => void }) {
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const { data: o } = useQuery(atlasQueries.point(useApiClient(), id));
  const type = all?.atlas.point_types.find((t) => t.id === o?.type)?.name;
  return (
    <div className={styles.picked}>
      <div className={styles.head}>
        <Icon name="building" size={32} />
        <div aria-live="polite">
          <h2 lang="en">{o?.name ?? ' '}</h2>
          <p className="small">
            {o
              ? `${type ?? ''}, ${all?.byId.get(o.district_id)?.name ?? ''}`
              : 'কেন্দ্রের তথ্য আসছে'}
          </p>
        </div>
        <button type="button" aria-label="বাছাই তুলে দিন" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className={styles.acts}>
        <Button kind="main" to={href.office(id)}>
          কেন্দ্রের পাতা খুলুন
        </Button>
        <Button icon="route" to={href.route(mine?.slug, `o-${id}`)}>
          পথ
        </Button>
      </div>
    </div>
  );
}

/** The upazilas round a tapped place, and the name of the one it is in. */
function useSurroundings(spot: (Spot & { district: string | null }) | null) {
  const api = useApiClient();
  const id = spot?.district ?? '';
  const { data: file } = useQuery({ ...atlasQueries.shape(api, id), enabled: !!id });
  const { data: areas } = useQuery(adminAreasQuery(api));
  const district = useAtlasIndex()?.byId.get(id)?.name;
  return useMemo(() => {
    if (!spot || !file || !areas) return { places: [], name: district };
    const names = new Map(areas.upazilas.map((u) => [u.id, u.name.bn ?? null]));
    const all = readDetail(file, (u) => names.get(u) ?? null).upazilas;
    const here = all.find((u) => u.name && u.shape.some((r) => inside(r, spot.x, spot.y)));
    return {
      places: all.flatMap((u) => (u.name ? [{ name: u.name, x: u.label[0], y: u.label[1] }] : [])),
      name: here?.name ? `${here.name}, ${district ?? ''}` : district,
    };
  }, [spot, file, areas, district]);
}

function Near({
  spot,
  place,
  where,
  reach,
  near,
}: {
  spot: boolean;
  place: string | undefined;
  where: '' | 'asking' | 'refused';
  reach: string;
  near: readonly { point: { id: string }; km: number }[];
}) {
  const first = near[0];
  const { data: o } = useQuery({
    ...atlasQueries.point(useApiClient(), first?.point.id ?? ''),
    enabled: !!first,
  });
  if (!spot)
    return (
      <p className={styles.help} aria-live="polite">
        {where === 'refused'
          ? 'অবস্থান পাওয়া যায়নি। মানচিত্রে চাপ দিয়ে জায়গা বেছে নিন।'
          : where === 'asking'
            ? 'অবস্থান খোঁজা হচ্ছে'
            : 'মানচিত্রে চাপ দিন, অথবা "আমার অবস্থান" বেছে নিন।'}
      </p>
    );
  if (!first)
    return (
      <div className={styles.help} aria-live="polite">
        <p className={styles.found}>{place}</p>
        <p>{bn(Number(reach))} কিমির মধ্যে কেন্দ্র নেই। পরিধি বাড়িয়ে দেখুন।</p>
      </div>
    );
  return (
    <div className={styles.help} aria-live="polite">
      <p className={styles.found}>{place}</p>
      <p>
        {bn(Number(reach))} কিমির মধ্যে {count(near.length)} কেন্দ্র।
      </p>
      {o ? (
        <Link to={href.office(o.id)}>
          <span>
            সবচেয়ে কাছে <b lang="en">{o.name}</b>, সোজা পথে{' '}
            {first.km < 1 ? '১ কিমির কম' : `${bn(first.km, 1)} কিমি`}
          </span>
        </Link>
      ) : null}
    </div>
  );
}

function Landscape({ text, ids }: { text: string | null; ids: readonly string[] }) {
  const all = useAtlasIndex();
  return (
    <div className={styles.more}>
      {text ? <p>{text}</p> : null}
      <ul className={styles.names}>
        {ids.map((id) => {
          const d = all?.byId.get(id);
          return d ? (
            <li key={id}>
              <Link to={href.district(d.slug)}>
                <Shape mark={d.mark} size={36} />
                {d.name}
              </Link>
            </li>
          ) : null;
        })}
      </ul>
    </div>
  );
}

/** The line keeps its place until the lights are on, so that the panel doesn't grow under the map. */
function Unknown({ total, drawn }: { total: number; drawn: number | undefined }) {
  if (drawn !== undefined && total <= drawn) return null;
  return (
    <p className={`small ${styles.unknown ?? ''}`}>
      {drawn === undefined
        ? '\u00a0'
        : `${count(total - drawn)} কেন্দ্রের অবস্থান জানা নেই, তাই মানচিত্রে নেই।`}
    </p>
  );
}
