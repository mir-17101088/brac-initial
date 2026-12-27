// When there is no way by this means: why, what the nearest thing is, and the road instead.
import { bn } from '../../lib/format/index.ts';
import type { Mode, Network, NoPlan } from '../../lib/travel/index.ts';
import { Button } from '../../ui/kit/Button.tsx';
import { nearestStation } from './journey.ts';
import type { End } from './places.ts';
import styles from './Route.module.css';

/** As in lib/travel/plan.ts: a station farther than this doesn't serve a place. */
const REACH = 45;

export function NoWay({
  plan,
  mode,
  from,
  to,
  net,
  onRoad,
}: {
  plan: NoPlan;
  mode: Mode;
  from: End;
  to: End;
  net: Network;
  onRoad: () => void;
}) {
  if (plan.none === 'same')
    return <p className={styles.answer}>দুই জায়গা একই। অন্য একটি বেছে নিন।</p>;
  const without =
    plan.none === 'no-rail'
      ? [to, from].find(
          (e) =>
            net.mainStation[e.district.id] === undefined &&
            (nearestStation(net, e.place)?.km ?? 99) > 8,
        )
      : undefined;
  const station = without && nearestStation(net, without.place);
  return (
    <div className={styles.answer} aria-live="polite">
      {plan.none === 'no-launch' ? (
        <>
          <p>এই দুই জায়গার মধ্যে লঞ্চের পথ পাওয়া যায়নি।</p>
          <p className="small">
            লঞ্চ আছে ঢাকা থেকে চাঁদপুর, বরিশাল, ভোলা, পটুয়াখালী, বরগুনা ও হাতিয়ায়।
          </p>
        </>
      ) : plan.none === 'no-rail' ? (
        <>
          <p>
            {without
              ? `${without.district.name} জেলা শহরে রেলস্টেশন নেই।`
              : 'রেলে এই দুই জায়গায় যাওয়ার টানা পথ নেই।'}
          </p>
          {station ? (
            <p className="small">
              সবচেয়ে কাছের স্টেশন {station.name}, সোজা পথে ~{bn(station.km)} কিমি দূরে
              {station.km > REACH ? '' : '। সেখান পর্যন্ত গিয়ে ট্রেনে ওঠার চেয়ে সড়কপথ ছোট'}।
            </p>
          ) : null}
        </>
      ) : (
        <p>এই দুই জায়গার মধ্যে পথ পাওয়া যায়নি।</p>
      )}
      {mode === 'road' ? null : (
        <Button kind="main" wide onClick={onRoad}>
          সড়কপথে দেখুন
        </Button>
      )}
    </div>
  );
}
