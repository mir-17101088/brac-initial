// A place in the URL is a district slug (its main town) or `o-<id>` for an office.
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { atlasQueries, useApiClient, useAtlasIndex, type AtlasDistrict } from '../../api/index.ts';
import type { Network, Place } from '../../lib/travel/index.ts';

export interface End {
  /** As in the URL. */
  key: string;
  name: string;
  district: AtlasDistrict;
  place: Place;
  /** Exact position for a maps app; a district's town otherwise. */
  office?: string;
  /** The office's own position is a guess, so the trip ends at the district town. */
  town?: boolean;
}

/** Undefined while loading, null when the URL names nothing we know. */
export function useEnd(key: string | undefined, net: Network | undefined): End | null | undefined {
  const all = useAtlasIndex();
  const id = key?.startsWith('o-') ? key.slice(2) : '';
  const { data: office, isError } = useQuery({
    ...atlasQueries.point(useApiClient(), id),
    enabled: !!id,
  });
  return useMemo(() => {
    if (!key || !all || !net) return undefined;
    const district = id ? all.byId.get(office?.district_id ?? '') : all.bySlug.get(key);
    if (!district) return id && !isError ? undefined : null;
    const [x, y] = net.towns[district.id] ?? (district.label as [number, number]);
    const centre: Place = { x, y, town: district.id };
    if (!office || !id) return { key, name: district.name, district, place: centre };
    return office.position === 'exact'
      ? { key, name: office.name, district, office: id, place: { x: office.x, y: office.y } }
      : { key, name: office.name, district, office: id, place: centre, town: true };
  }, [key, id, all, net, office, isError]);
}
