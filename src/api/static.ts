// Public map files built by data-pipeline/travel (OpenStreetMap data, no BRAC data, no sign-in):
// /geo/water.json for the country view, /geo/base.json close up, /geo/travel.json for journeys.
export async function getMapFile<T>(name: 'water' | 'base' | 'travel'): Promise<T> {
  // eslint-disable-next-line no-restricted-globals -- static files, outside the API client
  const res = await fetch(`${import.meta.env.BASE_URL}geo/${name}.json`);
  if (!res.ok) throw new Error(`Map file ${name}: HTTP ${res.status}`);
  return (await res.json()) as T;
}
