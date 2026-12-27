import { useLayoutEffect, useRef, useState } from 'react';
import type { AtlasDistrict } from '../../api/index.ts';
import { cx } from '../../ui/cx.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { Credits } from '../../ui/kit/Credits.tsx';
import type { Guide } from './DistrictPage.tsx';
import styles from './District.module.css';

export function About({ d, g }: { d: AtlasDistrict; g: Guide }) {
  return (
    <>
      {g.rivers.length ? (
        <>
          <h3>নদ-নদী</h3>
          <p className={styles.flow}>{g.rivers.join(', ')}</p>
        </>
      ) : null}
      <Intro text={g.intro} />
      <div className={styles.rows}>
        {g.portal_url ? (
          <p>
            <span>জেলা তথ্য বাতায়ন</span>
            <Button kind="text" to={g.portal_url}>
              {g.portal_url.replace(/^https?:\/\/(www\.)?/, '')}
            </Button>
          </p>
        ) : null}
        <p>
          <span>জেলার ভিডিও</span>
          <span className="small">তথ্য আসছে</span>
        </p>
      </div>
      <p className="small">প্রতিটি আলো একটি ব্র্যাক কেন্দ্র।</p>
      {d.picture ? (
        <Credits rows={[{ name: d.name, credit: d.picture.credit, sample: d.picture.sample }]} />
      ) : null}
    </>
  );
}

/** Three lines of BRAC's text, the rest when asked for. */
function Intro({ text }: { text: string }) {
  const p = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = p.current;
    if (el && !open) setCut(el.scrollHeight > el.clientHeight + 2);
  }, [text, open]);
  return (
    <div className={styles.intro}>
      <p ref={p} className={cx(styles.prose, !open && styles.short)}>
        {text}
      </p>
      {cut ? (
        <Button kind="text" expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'কম দেখান' : 'আরও পড়ুন'}
        </Button>
      ) : null}
    </div>
  );
}
