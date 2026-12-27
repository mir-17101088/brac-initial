import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAtlasIndex, useMyDistrict } from '../../api/index.ts';
import { bn } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { useLayers, useStage } from '../../ui/atlas/AtlasProvider.tsx';
import type { Scene } from '../../ui/atlas/types.ts';
import { Icon } from '../../ui/kit/Icon.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import { Browse } from './Browse.tsx';
import { MyDistrict } from './MyDistrict.tsx';
import { Shuffle } from './Shuffle.tsx';
import { Today } from './Today.tsx';
import styles from './Home.module.css';

export function HomePage() {
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const navigate = useNavigate();
  const scene = useMemo<Scene>(
    () => ({
      labels: 'none',
      glow: 1,
      base: 0.3,
      warm: mine ? [mine.id] : [],
      warmPoints: mine ? [mine.id] : [],
    }),
    [mine],
  );
  useLayers();
  useStage({
    size: 'home',
    scene,
    mode: 'tap',
    wave: true,
    // The country stands on the right; the question has the sea on the left.
    pad: (w, _h, wide) => (wide ? {} : { t: -14, b: -8, r: -4, l: Math.round(w * 0.36) }),
    on: {
      tap: ({ district }) => {
        const d = district && all?.byId.get(district);
        if (d) void navigate(href.map('d', d.slug));
      },
    },
  });
  const total = all?.atlas.service_point_total;

  return (
    <div className={styles.home}>
      <div className={styles.hero}>
        <Title>
          আজ কোথায় <br />
          যাবেন?
        </Title>
        <p>
          ৬৪ জেলা, <br />
          {total ? `${bn(total)}টি ব্র্যাক কেন্দ্র` : 'সারা দেশের ব্র্যাক কেন্দ্র'}
        </p>
      </div>
      <Link to={href.find()} state={{ focus: true }} className={styles.search}>
        <Icon name="search" size={22} />
        জেলা, কেন্দ্র বা কোড
      </Link>
      <Today />
      <div className={styles.pair}>
        <MyDistrict />
        <Shuffle />
      </div>
      <Browse />
    </div>
  );
}
