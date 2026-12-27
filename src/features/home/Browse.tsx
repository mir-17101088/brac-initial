// Ways into a district: by photo, or by name, one division or landscape at a time.
import { useState } from 'react';
import { Link } from 'react-router';
import { useAtlasIndex, useMyDistrict } from '../../api/index.ts';
import { bn } from '../../lib/format/index.ts';
import { href } from '../../lib/paths/index.ts';
import { DistrictPicture } from '../../ui/atlas/DistrictPicture.tsx';
import { Chips } from '../../ui/kit/Choice.tsx';
import { Credits } from '../../ui/kit/Credits.tsx';
import { Icon } from '../../ui/kit/Icon.tsx';
import styles from './Home.module.css';

export function Browse() {
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const [chosen, setChosen] = useState<string>();
  if (!all) return null;
  const { atlas, byId, division } = all;
  const photos = atlas.districts.filter((d) => d.picture);
  const lands = atlas.landscapes.filter((l) => l.district_ids.length);
  const open = chosen ?? mine?.division_id ?? '30';
  const land = lands.find((l) => l.id === open);
  const names = ((land ?? atlas.divisions.find((v) => v.id === open))?.district_ids ?? [])
    .map((id) => byId.get(id)!)
    .sort((a, b) => a.name.localeCompare(b.name, 'bn'));

  return (
    <>
      <section aria-labelledby="photos">
        <h2 id="photos">ছবিতে জেলা</h2>
        <ul className={styles.photos}>
          {photos.map((d) => (
            <li key={d.id}>
              <Link to={href.district(d.slug)}>
                <DistrictPicture id={d.id} photo={d.picture?.src} height={150} />
                {d.name}
              </Link>
            </li>
          ))}
        </ul>
        <Credits
          rows={photos.map((d) => ({
            name: d.name,
            credit: d.picture?.credit ?? '',
            sample: !!d.picture?.sample,
          }))}
        />
      </section>

      <section aria-labelledby="all">
        <h2 id="all">সব জেলা</h2>
        <Chips
          rail
          label="বিভাগ"
          value={open}
          onChange={setChosen}
          options={atlas.divisions.map((v) => ({ id: v.id, label: v.name }))}
        />
        <div className={styles.lands}>
          <Chips
            label="ভূপ্রকৃতি"
            value={open}
            onChange={setChosen}
            options={lands.map((l) => ({ id: l.id, label: l.name }))}
          />
        </div>
        <ul
          className={styles.names}
          aria-label={
            land ? `${land.name}, ${bn(names.length)}টি জেলা` : `${division.get(open)} বিভাগ`
          }
        >
          {names.map((d) => (
            <li key={d.id}>
              <Link to={href.district(d.slug)}>{d.name}</Link>
            </li>
          ))}
        </ul>
        {land ? (
          <>
            {land.source ? <p className="small">সূত্র: {land.source}</p> : null}
            <Link to={href.map(land.id)} className={styles.onMap}>
              মানচিত্রে দেখুন
              <Icon name="right" size={20} />
            </Link>
          </>
        ) : null}
      </section>
      <p className={`small ${styles.osm ?? ''}`}>
        মানচিত্রের নদী ও পথ: ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
      </p>
    </>
  );
}
