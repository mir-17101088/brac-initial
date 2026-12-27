// Below the map: how the estimate was made, the legs, districts on the way and offices by type.
import { Link } from 'react-router';
import { useAtlasIndex } from '../../api/index.ts';
import { bn, count } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import type { Bridge, Leg } from '../../lib/travel/index.ts';
import { Shape } from '../../ui/atlas/Shape.tsx';
import { Button } from '../../ui/kit/Button.tsx';
import { Icon, type IconName } from '../../ui/kit/Icon.tsx';
import { googleMaps, hoursText } from './journey.ts';
import type { End } from './places.ts';
import type { Journey } from './use-journey.ts';
import styles from './Route.module.css';

const LEG: Record<Leg['kind'], { icon: IconName; name: string }> = {
  road: { icon: 'bus', name: 'সড়কপথে' },
  ferry: { icon: 'ferry', name: 'ফেরিতে' },
  rail: { icon: 'train', name: 'ট্রেনে' },
  launch: { icon: 'ferry', name: 'লঞ্চে' },
};

const BESIDE = { road: 'রাস্তার', rail: 'রেলপথের', river: 'নদীপথের' } as const;

/** "দৌলতদিয়া–পাটুরিয়া" is how the map writes it; people say from and to. */
const crossing = (name: string | undefined) => (name ?? '').replace('–', ' থেকে ');

interface DetailsProps {
  journey: Journey;
  from: End;
  to: End;
  bridge: Bridge | null;
  /** The ferry way is on the map instead of the bridge. */
  byFerry: boolean;
  onSwitch: () => void;
}

export function Details({ journey, from, to, bridge, byFerry, onSwitch }: DetailsProps) {
  const all = useAtlasIndex();
  if (!all) return null;
  const { plan, view, types, perDistrict, marks } = journey;
  const ferry = plan.legs.some((l) => l.kind === 'ferry');
  const guess = [from, to].find((e) => e.town);
  const byCount = all.atlas.point_types
    .filter((t) => types.get(t.id))
    .sort((a, b) => types.get(b.id)! - types.get(a.id)!);
  return (
    <div className={styles.details}>
      <div>
        <p className="small">
          {ferry ? 'ফেরিতে প্রায় এক ঘণ্টা অপেক্ষা ধরা আছে। ' : ''}
          {plan.mode === 'rail'
            ? 'সরাসরি ট্রেন আছে কি না এবং কখন ছাড়ে, রেলওয়ের সূচিতে দেখে নিন।'
            : ''}
          {plan.mode === 'river' ? 'দৈর্ঘ্য মানচিত্র থেকে মাপা।' : ''}
        </p>
        {bridge?.ferry ? (
          <div className={styles.other}>
            {byFerry
              ? `${bridge.name} হয়ে গেলে সময় কম লাগে।`
              : `${crossing(bridge.ferry.legs.find((l) => l.kind === 'ferry')?.name)} ফেরিতেও যাওয়া যায়, ~${bn(bridge.ferry.km)} কিমি, ${hoursText(bridge.ferry.hours)}।`}
            <br />
            <Button kind="text" icon={byFerry ? 'route' : 'ferry'} onClick={onSwitch}>
              {byFerry ? 'সেতু হয়ে দেখুন' : 'ফেরি হয়ে দেখুন'}
            </Button>
          </div>
        ) : null}
        {plan.change ? (
          <p className={styles.warn}>পথে লাইনের মাপ বদলায়, তাই ট্রেন বদলাতে হবে।</p>
        ) : null}
        {guess ? (
          <p className={styles.warn}>
            {guess.name}: এই কেন্দ্রের অবস্থান আনুমানিক, তাই জেলা শহর পর্যন্ত পথ দেখানো হচ্ছে।
          </p>
        ) : null}
      </div>

      {plan.legs.length > 1 ? (
        <ol className={styles.legs}>
          {plan.legs.map((l, i) => (
            <li key={i}>
              <Icon name={LEG[l.kind].icon} size={22} />
              <span>
                {LEG[l.kind].name}
                {l.kind === 'ferry' && l.name ? `, ${crossing(l.name)}` : ''}
                {l.from && l.to ? `, ${l.from} থেকে ${l.to}` : ''}
              </span>
              <span>~{l.km < 1 ? '১' : bn(l.km)} কিমি</span>
            </li>
          ))}
        </ol>
      ) : null}

      {view.districts?.length ? (
        <section aria-labelledby="passing">
          <h3 id="passing">যে জেলাগুলো পড়বে</h3>
          <ul className={styles.strip}>
            {view.districts.map(({ id }) => {
              const d = all.byId.get(id);
              return d ? (
                <li key={id}>
                  <Link to={href.district(d.slug)}>
                    <Shape mark={d.mark} size={52} on={!!perDistrict.get(id)} />
                    {d.name}
                    <small>
                      {perDistrict.get(id)
                        ? `${count(perDistrict.get(id)!)} কেন্দ্র`
                        : 'কেন্দ্র নেই'}
                    </small>
                  </Link>
                </li>
              ) : null;
            })}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="offices">
        <h3 id="offices">পথের পাশে {count(marks.length)} ব্র্যাক কেন্দ্র</h3>
        <p className="small">{BESIDE[plan.mode]} ২ কিমির মধ্যে, আনুমানিক অবস্থান বাদে।</p>
        <ul className={styles.types}>
          {byCount.map((t) => (
            <li key={t.id}>
              <span>{t.name}</span>
              <b>{bn(types.get(t.id)!)}</b>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.onward}>
        <Button to={href.district(to.district.slug)}>{to.district.name} ঘুরে দেখুন</Button>
        <Button kind="text" to={googleMaps(from.place, to.place, plan.mode)}>
          গুগল ম্যাপে খুলুন
        </Button>
      </div>
    </div>
  );
}
