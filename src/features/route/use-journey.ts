// Plans the trip in all three ways, the chosen one first, and describes it for the map.
import { useEffect, useMemo, useState } from 'react';
import {
  bridgeOn,
  isPlan,
  planTrip,
  type Bridge,
  type Mode,
  type Network,
  type NoPlan,
  type Plan,
} from '../../lib/travel/index.ts';
import { useAtlas } from '../../ui/atlas/AtlasProvider.tsx';
import type { RouteView } from '../../ui/atlas/types.ts';
import { crossed, passed } from './journey.ts';
import type { End } from './places.ts';

export const MODES: readonly Mode[] = ['road', 'rail', 'river'];
interface Plans extends Partial<Record<Mode, Plan | NoPlan>> {
  /** The great bridge the road trip crosses, with the ferry that could replace it. */
  bridge?: Bridge | null;
}
type Step = Mode | 'bridge';

export function usePlans(
  net: Network | undefined,
  from: End | null | undefined,
  to: End | null | undefined,
  mode: Mode,
): Plans {
  const [done, setDone] = useState<{ from?: End; to?: End; plans: Plans }>({ plans: {} });
  const fresh = !!from && !!to && done.from?.key === from.key && done.to?.key === to.key;
  const plans: Plans = fresh ? done.plans : {};
  const steps: readonly Step[] = [mode, 'road', 'bridge', ...MODES];
  const missing = steps.find((s) => plans[s] === undefined);
  const { road } = plans;
  useEffect(() => {
    if (!net || !from || !to || !missing) return;
    // One at a time, between frames: a long road can take a moment on an old phone.
    const timer = window.setTimeout(
      () => {
        const found =
          missing !== 'bridge'
            ? planTrip(net, missing, from.place, to.place)
            : road && isPlan(road)
              ? bridgeOn(net, road, from.place, to.place)
              : null;
        setDone((d) => ({
          from,
          to,
          plans: {
            ...(d.from?.key === from.key && d.to?.key === to.key ? d.plans : {}),
            [missing]: found,
          },
        }));
      },
      missing === mode ? 40 : 300,
    );
    return () => window.clearTimeout(timer);
    // `from` and `to` are new objects on every render; their keys say whether they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, from?.key, to?.key, missing, mode, road]);
  return plans;
}

export interface Journey {
  plan: Plan;
  view: RouteView;
  /** Offices passed, by type. */
  types: ReadonlyMap<string, number>;
  /** Shares of the way at which an office is passed, in order: the counter climbs through these. */
  marks: readonly number[];
  /** Offices passed in each district. */
  perDistrict: ReadonlyMap<string, number>;
}

/** Offices this close to the line count as "on the way", in km. */
export const NEAR_KM = 2;

export function useJourney(plan: Plan | NoPlan | undefined, key: string): Journey | null {
  const { engine, lit } = useAtlas();
  return useMemo(() => {
    if (!plan || !isPlan(plan) || !engine || !lit) return null;
    const model = engine.model;
    const ctx = document.createElement('canvas').getContext('2d')!;
    const exact = model.points.filter((p) => !p.approx);
    const met = passed(plan.line, exact, NEAR_KM);
    const types = new Map<string, number>();
    const perDistrict = new Map<string, number>();
    const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    met.forEach(({ i }) => {
      add(types, exact[i]!.type);
      add(perDistrict, exact[i]!.district);
    });
    return {
      plan,
      types,
      perDistrict,
      marks: met.map((m) => m.at),
      view: {
        key: `${key} ${plan.mode}`,
        line: plan.line,
        parts: plan.legs.map((l) => ({ kind: l.kind, line: l.line })),
        vehicle: plan.mode,
        districts: crossed(plan.line, (x, y) => model.districtAt(ctx, x, y, 0)?.id),
        points: new Map(met.map((m) => [exact[m.i]!.id, m.at])),
      },
    };
  }, [plan, key, engine, lit]);
}
