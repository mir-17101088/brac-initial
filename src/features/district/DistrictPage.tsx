// One district: its photo inside its own outline, evening, its lights, then one group of facts at
// a time. Districts whose content BRAC hasn't sent yet get a shorter page (Coming.tsx).
import { useQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  adminAreasQuery,
  atlasQueries,
  useApiClient,
  useAtlasIndex,
  useMyDistrict,
  useVisits,
  type AtlasDistrict,
  type Schema,
} from '../../api/index.ts';
import { bn } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { remember } from '../../lib/recent.ts';
import { usePageChrome, useReturning } from '../../lib/shell/index.ts';
import { useSwipe } from '../../lib/use-swipe.ts';
import { useWide } from '../../lib/use-wide.ts';
import { useAtlas, useLayers, useStage } from '../../ui/atlas/AtlasProvider.tsx';
import { Stamp } from '../../ui/atlas/Stamp.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { useDistrictOnMap } from '../../ui/atlas/use-district.ts';
import { cx } from '../../ui/cx.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Icon } from '../../ui/kit/Icon.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import { toast } from '../../ui/kit/Toast.tsx';
import { About } from './About.tsx';
import { Brac } from './Brac.tsx';
import { Coming } from './Coming.tsx';
import { Context } from './Context.tsx';
import { aboutDistrict, lineFor } from './facts.ts';
import { useDusk } from './use-dusk.ts';
import { Visit } from './Visit.tsx';
import { Yours } from './Yours.tsx';
import styles from './District.module.css';

export type Guide = Schema<'DistrictGuide'>;

const GROUPS = [
  { id: 'about', name: 'পরিচিতি', title: 'জেলা পরিচিতি' },
  { id: 'brac', name: 'ব্র্যাক', title: 'ব্র্যাক এই জেলায়' },
  { id: 'context', name: 'প্রেক্ষাপট', title: 'প্রেক্ষাপট' },
  { id: 'visit', name: 'যাওয়ার আগে', title: 'যাওয়ার আগে' },
  { id: 'you', name: 'আপনার অংশ', title: 'আপনার অংশ' },
] as const;
type GroupId = (typeof GROUPS)[number]['id'];

export function DistrictPage() {
  const { slug = '', group } = useParams();
  const all = useAtlasIndex();
  if (!all) return <p className="small">জেলার তথ্য আসছে</p>;
  const d = all.bySlug.get(slug);
  if (!d)
    return (
      <>
        <Title>এই নামে জেলা নেই</Title>
        <Button kind="main" to={href.find()}>
          জেলা খুঁজুন
        </Button>
      </>
    );
  return (
    <District
      key={d.id}
      d={d}
      group={GROUPS.find((g) => g.id === group)?.id ?? 'about'}
      asked={!!group}
    />
  );
}

function District({ d, group, asked }: { d: AtlasDistrict; group: GroupId; asked: boolean }) {
  const api = useApiClient();
  const navigate = useNavigate();
  const all = useAtlasIndex()!;
  const mine = useMyDistrict();
  const wide = useWide();
  const visits = useVisits();
  const been = !!visits.seen?.has(d.id);
  const own = visits.home === d.id;
  const [stamped, setStamped] = useState(false);
  // The fine river banks wait until the map has landed here: reading them takes a slow phone a while.
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  useLayers(...(landed ? (['base'] as const) : []));
  const { lit, engine } = useAtlas();
  const guide = useQuery({ ...atlasQueries.guide(api, d.id), enabled: d.has_guide });
  const shape = useQuery(atlasQueries.shape(api, d.id));
  const areas = useQuery(adminAreasQuery(api));
  const names = useMemo(
    () => areas.data && new Map(areas.data.upazilas.map((u) => [u.id, u.name.bn ?? null] as const)),
    [areas.data],
  );
  const said = useMemo(() => {
    if (d.has_guide) return undefined;
    const own = areas.data?.upazilas.filter((u) => u.district_id === d.id) ?? [];
    // Some lists have gaps, or city areas among the upazilas: half a list is no answer.
    const whole = own.length === d.upazila_count && own.every((u) => u.name.bn);
    return aboutDistrict(
      d,
      all.atlas,
      mine,
      whole ? own.map((u) => u.name.bn!) : [],
      lit && engine ? engine.model.points : [],
    );
  }, [d, all, mine, areas.data, lit, engine]);
  useDistrictOnMap(d.id, shape.data, names, d.picture?.src);
  const dusk = useDusk(d, lit);
  /** The hazard whose upazilas are shown. */
  const [hazard, setHazard] = useState(0);

  const risk = guide.data?.risk?.hazards[hazard];
  const showRisk = wide && group === 'context' && !!risk;
  const on = dusk.on;
  const scene = useMemo<Scene>(
    () => ({
      only: [d.id],
      focus: d.id,
      quiet: true,
      dim: 0.04,
      haze: 0,
      base: 0.3,
      labels: showRisk ? 'upazila' : 'none',
      photo: d.picture && !showRisk ? 1 : 0,
      dusk: dusk.dusk ? 1 : 0,
      points: (p) => p.district === d.id && (!on || on.has(p.type)) && !showRisk,
      upazilas: showRisk ? risk.upazila_ids : [],
    }),
    [d, on, dusk.dusk, showRisk, risk],
  );
  useStage({
    size: 'page',
    scene,
    fit: [d.id],
    maxScale: 9,
    mode: 'tap',
    pad: () => ({ t: 8, b: 6 }),
    on: { tap: dusk.skip },
  });
  usePageChrome({ title: d.name });
  useEffect(() => remember({ to: href.district(d.slug), name: d.name, mark: d.mark }), [d]);

  const top = useRef<HTMLDivElement>(null);
  /** The next change of group should move the page. */
  const returning = useReturning();
  const jump = useRef(asked && !returning);
  const at = GROUPS.findIndex((g) => g.id === group);
  /** The side the new group enters from: 1 is the right. */
  const [side, setSide] = useState(0);
  const open = (id: GroupId) => {
    if (id === group) toBar();
    setSide(Math.sign(GROUPS.findIndex((g) => g.id === id) - at));
    jump.current = true;
    void navigate(href.district(d.slug, id), { replace: true, preventScrollReset: true });
  };
  /** The name bar of the groups goes to the top of the screen. */
  const toBar = () => {
    if (top.current)
      window.scrollTo(
        0,
        top.current.getBoundingClientRect().top + window.scrollY - (wide ? 64 : 56),
      );
  };
  // After a switch, or when the page was opened on a group (the emergency link does this).
  const ready = !!guide.data;
  useLayoutEffect(() => {
    if (!ready || !jump.current) return;
    jump.current = false;
    toBar();
    // Only when the group changes or the text arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, group]);

  const block = useRef<HTMLElement>(null);
  useSwipe(
    block,
    (dir) => {
      const to = GROUPS[at + dir];
      if (to) open(to.id);
    },
    !wide,
  );

  const mark = (to: boolean) => {
    visits.set(d.id, to);
    setStamped(to);
    if (!to) return;
    toast(`${d.name} জেলার সিল জমা হলো`);
    const place = engine?.model.district(d.id);
    if (place && window.scrollY < 200) engine?.burst(place.label[0], place.label[1]);
  };
  const next = GROUPS[at + 1];
  const g = guide.data;
  const yours = <Yours d={d} been={been} own={own} fresh={stamped} />;

  return (
    <div className={styles.district}>
      {been ? (
        <span className={styles.onStage}>
          <Stamp mark={d.mark} size={52} fresh={stamped} />
        </span>
      ) : null}
      <Title>{d.name}</Title>
      {(g ?? said)?.line ? <p className={styles.line}>{(g ?? said)?.line}</p> : null}
      <p className="small">{lineFor(d, all.division.get(d.division_id))}</p>
      {g?.draft ? <p className={styles.draft}>খসড়া, যাচাই বাকি</p> : null}

      <div className={styles.actions}>
        <Link to={href.offices(d.slug)} className={styles.first}>
          <Icon name="building" />
          কেন্দ্র
        </Link>
        <Link to={mine && mine.id !== d.id ? href.route(mine.slug, d.slug) : href.route(d.slug)}>
          <Icon name="route" />
          পথ
        </Link>
        {d.has_guide ? (
          <button type="button" onClick={() => open('visit')}>
            <Icon name="phone" />
            জরুরি
          </button>
        ) : (
          <a href="tel:999">
            <Icon name="phone" />
            জরুরি ৯৯৯
          </a>
        )}
        {own ? null : (
          <button
            type="button"
            aria-pressed={been}
            className={cx(been && styles.been)}
            onClick={() => mark(!been)}
          >
            <Icon name={been ? 'check' : 'foot'} />
            গিয়েছি
          </button>
        )}
      </div>

      {said ? (
        <Coming d={d} facts={said.facts}>
          {yours}
        </Coming>
      ) : g ? (
        <>
          <div ref={top} />
          <nav className={styles.groups} aria-label="পাতার অংশ">
            {GROUPS.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-current={x.id === group ? 'true' : undefined}
                onClick={() => open(x.id)}
              >
                {x.name}
              </button>
            ))}
          </nav>
          <div className={styles.clip}>
            <section
              key={group}
              ref={block}
              className={cx(
                styles.group,
                side > 0 && styles.fromRight,
                side < 0 && styles.fromLeft,
              )}
              aria-labelledby="group"
            >
              <h2 id="group" className="vh">
                {GROUPS.find((x) => x.id === group)?.title}
              </h2>
              {group === 'about' ? <About d={d} g={g} /> : null}
              {group === 'brac' ? <Brac d={d} g={g} wide={wide} /> : null}
              {group === 'context' ? (
                <Context d={d} g={g} hazard={hazard} onHazard={setHazard} wide={wide} />
              ) : null}
              {group === 'visit' ? <Visit d={d} g={g} mine={mine} /> : null}
              {group === 'you' ? yours : null}
              {next ? (
                <button type="button" className={styles.next} onClick={() => open(next.id)}>
                  <span>
                    এরপর: <b>{next.title}</b>
                  </span>
                  <Icon name="right" size={22} />
                </button>
              ) : null}
            </section>
          </div>
        </>
      ) : guide.isError ? (
        <>
          <p>এই জেলার লেখা আসেনি।</p>
          <Button kind="text" onClick={() => void guide.refetch()}>
            আবার চেষ্টা করুন
          </Button>
        </>
      ) : (
        <p className="small">জেলার লেখা আসছে</p>
      )}
      <span className="vh" aria-live="polite">
        {dusk.on ? '' : `${bn(d.point_total)}টি কেন্দ্রের আলো জ্বলেছে`}
      </span>
    </div>
  );
}
