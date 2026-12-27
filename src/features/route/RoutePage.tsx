// A small journey between any two districts or offices: the real line draws itself, a vehicle
// runs it, districts light up as it enters and BRAC's offices by the road are counted.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import {
  atlasQueries,
  useAtlasIndex,
  useMyDistrict,
  useVisits,
  type AtlasDistrict,
} from '../../api/index.ts';
import { bn, count } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { isPlan, KM_PER_UNIT, type Mode } from '../../lib/travel/index.ts';
import { useAtlas, useLayers, useStage } from '../../ui/atlas/AtlasProvider.tsx';
import { MapButtons } from '../../ui/atlas/MapButtons.tsx';
import { MapCredit } from '../../ui/atlas/MapCredit.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { usePeek } from '../../ui/atlas/usePeek.ts';
import { cx } from '../../ui/cx.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Segments } from '../../ui/kit/Choice.tsx';
import { Icon, type IconName } from '../../ui/kit/Icon.tsx';
import { Details } from './Details.tsx';
import { hoursText } from './journey.ts';
import { NoWay } from './NoWay.tsx';
import { Picker } from './Picker.tsx';
import { useEnd } from './places.ts';
import { MODES, useJourney, usePlans } from './use-journey.ts';
import styles from './Route.module.css';

const MODE: Record<Mode, { name: string; icon: IconName }> = {
  road: { name: 'সড়ক', icon: 'bus' },
  rail: { name: 'রেল', icon: 'train' },
  river: { name: 'নদী', icon: 'ferry' },
};
const HOW: Record<Mode, string> = {
  road: 'গড় গতি ধরে হিসাব, যানজট ধরা হয়নি।',
  rail: 'গড় গতি ধরে হিসাব, দেরি ধরা হয়নি।',
  river: 'গড় গতি ধরে হিসাব। কোন লঞ্চ চলছে, ঘাটে জেনে নিন।',
};
type Side = 'from' | 'to';
/** A longer road takes a little longer to draw, within reason. */
const runTime = (km: number) => Math.min(5200, Math.max(2600, 1800 + km * 9));

export function RoutePage() {
  const params = useParams();
  const mode: Mode = params.mode === 'rail' || params.mode === 'river' ? params.mode : 'road';
  const navigate = useNavigate();
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const { engine } = useAtlas();
  const network = useQuery(atlasQueries.network());
  const net = network.data;
  const from = useEnd(params.from ?? mine?.slug, net);
  const to = useEnd(params.to, net);
  // The picker is a step of its own in the history, so that Back closes it.
  const picking = (useLocation().state as { pick?: Side } | null)?.pick;
  const [panel, peek] = usePeek();
  const [passedBy, setPassedBy] = useState(1);

  const plans = usePlans(net, from, to, mode);
  const trip = `${from?.key} ${to?.key}`;
  /** The trip for which the ferry was chosen over the bridge. */
  const [ferryFor, setFerryFor] = useState('');
  const bridge = mode === 'road' ? plans.bridge : null;
  const byFerry = !!bridge?.ferry && ferryFor === trip;
  const plan = byFerry ? bridge.ferry : plans[mode];
  const journey = useJourney(plan, byFerry ? `${trip} ferry` : trip);
  const route = journey?.view;

  const go = (a: string | undefined, b: string | undefined, m: Mode = mode) =>
    void navigate(href.route(a, b, b && m !== 'road' ? m : undefined), {
      replace: true,
      preventScrollReset: true,
    });
  const pick = (side: Side) => void navigate('.', { state: { pick: side } });
  const choose = (side: Side, key: string) =>
    side === 'from' ? go(key, to?.key) : go(from?.key ?? mine?.slug, key);

  const scene = useMemo<Scene>(() => {
    const pins = [
      ...(from ? [{ ...from.place, kind: 'from' as const, label: from.name }] : []),
      ...(to ? [{ ...to.place, kind: 'to' as const, label: to.name }] : []),
    ];
    return {
      base: 1,
      net: mode,
      soft: route ? 0.16 : 0.5,
      haze: 0,
      labels: 'named',
      named:
        route?.districts
          ?.map((d) => d.id)
          .filter((id) => id !== from?.district.id && id !== to?.district.id) ?? [],
      pins,
      ...(route ? { route } : {}),
    };
  }, [route, from, to, mode]);
  const fit = useMemo(() => {
    if (!from || !to) return 'country' as const;
    const line = route?.line ?? [from.place.x, from.place.y, to.place.x, to.place.y];
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < line.length; i += 2) {
      x0 = Math.min(x0, line[i]!);
      x1 = Math.max(x1, line[i]!);
      y0 = Math.min(y0, line[i + 1]!);
      y1 = Math.max(y1, line[i + 1]!);
    }
    return { box: [x0 - 4, y0 - 4, x1 + 4, y1 + 4] as const };
  }, [route, from, to]);

  useLayers('base', 'travel');
  useStage({
    size: picking ? 'off' : 'full',
    peek,
    scene,
    fit,
    // Room on the right for the zoom buttons, so that they never cover an end of the trip.
    pad: (_w, _h, wide) => (to ? { t: 34, b: wide ? 20 : 34, l: 26, r: wide ? 60 : 56 } : {}),
    maxScale: 14,
    mode: 'full',
    on: {
      tap: ({ district }) => {
        const d = district && all?.byId.get(district);
        if (d && !to && d.slug !== from?.key) choose('to', d.slug);
      },
    },
  });

  const runKey = route?.key;
  const km = plan && isPlan(plan) ? plan.km : 0;
  useEffect(() => {
    if (runKey) engine?.play(runTime(km), setPassedBy, 750);
  }, [engine, runKey, km]);

  if (picking)
    return (
      <Picker
        side={picking}
        onPick={(key) => choose(picking, key)}
        current={picking === 'from' ? to?.key : from?.key}
      />
    );

  const offices = journey?.marks.filter((at) => at <= passedBy).length ?? 0;
  return (
    <div className={styles.route}>
      <MapButtons />
      <MapCredit />
      <div ref={panel}>
        <h1 className="vh">পথ</h1>
        <div className={cx(styles.ends, to && styles.both)}>
          <button type="button" onClick={() => pick('from')}>
            <small>কোথা থেকে</small>
            <span>
              {from
                ? from.name
                : from === null
                  ? 'জায়গাটি পাওয়া যায়নি'
                  : 'জেলা বা কেন্দ্র বেছে নিন'}
            </span>
          </button>
          <button type="button" onClick={() => pick('to')} className={cx(!to && styles.empty)}>
            <small>কোথায় যাবেন</small>
            <span>
              {to ? to.name : to === null ? 'জায়গাটি পাওয়া যায়নি' : 'জেলা বা কেন্দ্র বেছে নিন'}
            </span>
          </button>
          {to ? (
            <button
              type="button"
              className={styles.swap}
              aria-label="উল্টো পথ দেখুন"
              onClick={() => go(to.key, from?.key)}
            >
              <Icon name="swap" size={22} />
            </button>
          ) : null}
        </div>
        <Segments
          label="কীভাবে যাবেন"
          value={mode}
          onChange={(m) => go(from?.key ?? params.from, to?.key ?? params.to, m)}
          options={MODES.map((m) => {
            const p = plans[m];
            return {
              id: m,
              icon: MODE[m].icon,
              label: (
                <span className={styles.mode}>
                  {MODE[m].name}
                  {p ? <small>{isPlan(p) ? `~${bn(p.km)} কিমি` : 'পথ নেই'}</small> : null}
                </span>
              ),
            };
          })}
        />
        {network.isError ? (
          <div className={styles.answer}>
            <p>পথের মানচিত্র আসেনি।</p>
            <Button kind="text" onClick={() => void network.refetch()}>
              আবার চেষ্টা করুন
            </Button>
          </div>
        ) : from === null || to === null ? (
          <p className={styles.answer}>জায়গাটি পাওয়া যায়নি, আবার বেছে নিন।</p>
        ) : !to ? (
          <Ideas from={from?.district} towns={net?.towns} onPick={(slug) => choose('to', slug)} />
        ) : plan && isPlan(plan) ? (
          <div className={styles.answer} aria-live="polite">
            <p className={styles.sum}>
              <b className="big">~{bn(plan.km)} কিমি</b>
              <span>{hoursText(plan.hours)}</span>
            </p>
            <div className={styles.counter}>
              <p>
                এই পথে <b>{count(offices)}</b> ব্র্যাক কেন্দ্র
              </p>
              <button type="button" onClick={() => engine?.play(runTime(km), setPassedBy)}>
                <Icon name="replay" size={20} />
                আবার চালান
              </button>
            </div>
            <p className="small">
              {byFerry ? 'ফেরি হয়ে। ' : bridge ? `${bridge.name} হয়ে। ` : ''}
              {HOW[mode]}
            </p>
          </div>
        ) : plan && from && to && net ? (
          <NoWay
            plan={plan}
            mode={mode}
            from={from}
            to={to}
            net={net}
            onRoad={() => go(from.key, to.key, 'road')}
          />
        ) : (
          <p className={styles.answer}>পথ খুঁজছি</p>
        )}
      </div>
      {journey && from && to ? (
        <Details
          journey={journey}
          from={from}
          to={to}
          bridge={bridge ?? null}
          byFerry={byFerry}
          onSwitch={() => {
            setFerryFor(byFerry ? '' : trip);
            window.scrollTo(0, 0);
          }}
        />
      ) : null}
    </div>
  );
}

/** Three places to start with: the capital, the nearest and the farthest I haven't seen. */
function Ideas({
  from,
  towns,
  onPick,
}: {
  from: AtlasDistrict | undefined;
  towns: Record<string, [number, number]> | undefined;
  onPick: (slug: string) => void;
}) {
  const all = useAtlasIndex();
  const { seen } = useVisits();
  if (!all || !from || !towns) return <p className={styles.answer}>মানচিত্র আসছে</p>;
  const here = towns[from.id];
  const far = (d: AtlasDistrict) => {
    const there = towns[d.id];
    return here && there ? Math.hypot(here[0] - there[0], here[1] - there[1]) * KM_PER_UNIT : 0;
  };
  const rest = all.atlas.districts
    .filter((d) => d.id !== from.id && d.slug !== 'dhaka' && !seen?.has(d.id))
    .sort((a, b) => far(a) - far(b));
  const dhaka = from.slug === 'dhaka' ? undefined : all.bySlug.get('dhaka');
  const ideas = [
    dhaka && { d: dhaka, note: '' },
    rest[0] && { d: rest[0], note: 'কাছের, এখনো যাননি' },
    rest.length > 1 && { d: rest[rest.length - 1]!, note: 'সবচেয়ে দূরের' },
  ].filter((x): x is { d: AtlasDistrict; note: string } => !!x);
  return (
    <ul className={styles.ideas}>
      {ideas.map(({ d, note }) => (
        <li key={d.id}>
          <button type="button" onClick={() => onPick(d.slug)}>
            {d.name}
            {note ? <small>{note}</small> : <small>রাজধানী</small>}
          </button>
        </li>
      ))}
    </ul>
  );
}
