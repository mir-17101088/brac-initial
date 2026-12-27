// The games in one place: today's district first, two short ones below, then where I stand this week.
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { atlasQueries, useApiClient, useAtlasIndex } from '../../api/index.ts';
import { bn } from '../../lib/format/index.ts';
import { readBest } from '../../lib/game/best.ts';
import { clueNumber } from '../../lib/game/ring.ts';
import { href } from '../../lib/paths/index.ts';
import { isPlan, planTrip, type Network } from '../../lib/travel/index.ts';
import { useLayers, useStage } from '../../ui/atlas/AtlasProvider.tsx';
import { StillMap } from '../../ui/atlas/StillMap.tsx';
import type { Scene, View } from '../../ui/atlas/types.ts';
import { cx } from '../../ui/cx.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Icon } from '../../ui/kit/Icon.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import styles from './Hub.module.css';

/** The pictures for the two short games are drawn by the same map as everything else. */
const DASH: View = {
  fit: ['61', '39', '72'],
  pad: { t: 14, b: 14, r: 14, l: 206 },
  scene: { labels: 'none', warm: ['61'], warmPoints: ['61'], dim: 0.5, soft: 0.5, haze: 0 },
};
/** Dhaka to Rajbari by road, as it really runs. */
function farView(net: Network | undefined): View {
  const [from, to] = [net?.towns['82'], net?.towns['26']];
  const plan =
    net && from && to
      ? planTrip(net, 'road', { x: from[0], y: from[1] }, { x: to[0], y: to[1] })
      : null;
  return {
    fit: { box: [345, 640, 525, 790] }, // the road swings south to the Padma bridge
    pad: { t: 16, b: 14, r: 16, l: 196 },
    scene: {
      labels: 'none',
      base: 0.9,
      points: () => false,
      dim: 0,
      haze: 0,
      ...(plan && isPlan(plan)
        ? { route: { key: 'far', line: plan.line, parts: [], vehicle: 'road' as const } }
        : {}),
      ...(from && to
        ? {
            pins: [
              { x: from[0], y: from[1], kind: 'from' as const },
              { x: to[0], y: to[1], kind: 'to' as const },
            ],
          }
        : {}),
    },
  };
}

export function HubPage() {
  const api = useApiClient();
  const { data: round } = useQuery(atlasQueries.today(api));
  const { data: board } = useQuery(atlasQueries.board(api));
  const all = useAtlasIndex();
  const net = useQuery(atlasQueries.network()).data;
  const far = useMemo(() => farView(net), [net]);
  const best = readBest();
  const answer = round?.answer?.district_id;
  const found = answer ? all?.byId.get(answer) : undefined;
  const scene = useMemo<Scene>(() => {
    if (answer)
      return {
        only: [answer],
        warm: [answer],
        warmPoints: [answer],
        dim: 0.16,
        labels: 'none',
        lead: answer,
      };
    if (!round || round.area.length === 64) return { labels: 'none', glow: 1 };
    return { only: round.area, wrong: round.wrong, dim: 0.06, haze: 0, labels: 'none' };
  }, [round, answer]);
  useLayers('base', 'travel');
  useStage({
    size: 'band',
    scene,
    fit: !answer && round && round.area.length < 64 ? round.area : 'country',
    maxScale: 2,
  });

  return (
    <div className={styles.hub}>
      <section>
        <Title>আজকের জেলা</Title>
        {round && found ? (
          <>
            <p className="clue">
              {round.answer?.points
                ? `ছিল ${found.name}। পেয়েছেন ${bn(round.answer.points)} পয়েন্ট।`
                : `ছিল ${found.name}। কাল নতুন জেলা আসবে।`}
            </p>
            <Button kind="main" wide to={href.district(found.slug)}>
              {found.name} ঘুরে দেখুন
            </Button>
            <Button kind="text" to={href.today()}>
              ফলাফল ও অনুশীলন
            </Button>
          </>
        ) : (
          <>
            <p className={styles.rule}>পাঁচটি সূত্র, একটি জেলা। যত আগে ধরবেন, তত বেশি পয়েন্ট।</p>
            <p className="clue">
              {round ? (round.clues[round.clues.length - 1] ?? '') : 'সূত্র আসছে'}
            </p>
            <Button kind="main" wide to={href.today()}>
              {round && clueNumber(round) > 1 ? 'খেলায় ফিরুন' : 'মানচিত্রে উত্তর দিন'}
            </Button>
          </>
        )}
      </section>

      <section aria-labelledby="short">
        <h2 id="short">ঝটপট খেলা</h2>
        <GameCard
          to={href.dash()}
          view={DASH}
          name="৬০ সেকেন্ডে কয়টা?"
          rule="নাম দেখে মানচিত্রে জেলার জায়গায় চাপ দিন।"
          best={best.dash === undefined ? null : `আপনার সেরা ${bn(best.dash)}টি`}
        />
        <GameCard
          to={href.far()}
          view={far}
          name="কত দূর?"
          rule="দুই জেলার রাস্তার দূরত্ব আন্দাজ করুন।"
          best={best.far === undefined ? null : `আপনার সেরা: গড়ে ${bn(best.far)} কিমি এদিক-ওদিক`}
        />
      </section>

      <section>
        <Link to={href.week()} className={styles.rank}>
          <span className={cx(styles.place, !board?.me && styles.none)}>
            {board?.me ? bn(board.me.rank) : <Icon name="rank" size={30} />}
          </span>
          <span>
            <b>
              {board?.me ? `এই সপ্তাহে আপনি ${bn(board.me.rank)} নম্বরে` : 'এই সপ্তাহের তালিকা'}
            </b>
            <small>
              {board?.me
                ? `${bn(board.me.points)} পয়েন্ট, তালিকা দেখুন`
                : 'আজকের জেলা খেললে তালিকায় আপনার নাম আসবে।'}
            </small>
          </span>
          <Icon name="right" size={20} />
        </Link>
        <p className="small">সাপ্তাহিক তালিকায় শুধু আজকের জেলার পয়েন্ট যোগ হয়।</p>
      </section>
    </div>
  );
}

function GameCard({
  to,
  view,
  name,
  rule,
  best,
}: {
  to: string;
  view: View;
  name: string;
  rule: string;
  best: string | null;
}) {
  return (
    <Link to={to} className={styles.game}>
      <StillMap view={view} className={styles.picture} />
      <h3>{name}</h3>
      <p>{rule}</p>
      <small>{best ?? 'এখনো খেলেননি'}</small>
    </Link>
  );
}
