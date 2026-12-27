// My part of a district page: its stamp, a private note, a correction, and where to go next.
import { useState } from 'react';
import { Link } from 'react-router';
import { useAtlasIndex, type AtlasDistrict } from '../../api/index.ts';
import { keepNote, readNotes } from '../../lib/notes.ts';
import { href } from '../../lib/paths/index.ts';
import { Shape } from '../../ui/atlas/Shape.tsx';
import { Stamp } from '../../ui/atlas/Stamp.tsx';
import { Button } from '../../ui/kit/Button.tsx';
import styles from './District.module.css';

interface YoursProps {
  d: AtlasDistrict;
  been: boolean;
  /** My posting district. */
  own: boolean;
  /** Marked just now: the stamp lands. */
  fresh: boolean;
}

export function Yours({ d, been, own, fresh }: YoursProps) {
  const all = useAtlasIndex();
  const [note, setNote] = useState(() => readNotes()[d.id] ?? '');
  return (
    <>
      {been ? (
        <div className={styles.stamp}>
          <Stamp mark={d.mark} size={112} fresh={fresh} />
          <div>
            <p className={styles.kept}>
              {own ? 'এটি আপনার নিজের জেলা' : 'যেসব জেলায় গিয়েছেন, তার তালিকায় আছে'}
            </p>
            {own ? <p>তাই সিলটি প্রথম দিন থেকেই আছে।</p> : null}
          </div>
        </div>
      ) : null}

      <h3>
        <label htmlFor="note">আমার নোট</label>
      </h3>
      <textarea
        id="note"
        className={styles.note}
        rows={3}
        value={note}
        placeholder="কার সঙ্গে দেখা হলো, কী মনে রাখবেন"
        onChange={(e) => {
          setNote(e.target.value);
          keepNote(d.id, e.target.value);
        }}
      />
      <p className="small">নোট শুধু এই ফোনে থাকে।</p>

      <h3>পাশের জেলা</h3>
      <ul className={styles.neighbours}>
        {d.neighbours.map((id) => {
          const n = all?.byId.get(id);
          return n ? (
            <li key={id}>
              <Link to={href.district(n.slug)}>
                <Shape mark={n.mark} size={56} />
                {n.name}
              </Link>
            </li>
          ) : null;
        })}
      </ul>
      {d.has_guide ? (
        <Button kind="text" to={href.contribute(d.slug)}>
          ভুল চোখে পড়েছে? জানান
        </Button>
      ) : null}
    </>
  );
}
