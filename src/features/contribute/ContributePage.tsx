// A correction or an addition from a colleague. The text is kept as a draft until it is sent.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import {
  atlasQueries,
  useApiClient,
  useAtlasIndex,
  useMyDistrict,
  type Schema,
} from '../../api/index.ts';
import { formatRelativeDate } from '../../lib/format/index.ts';
import { useStage } from '../../ui/atlas/AtlasProvider.tsx';
import { Button } from '../../ui/kit/Button.tsx';
import { Title } from '../../ui/kit/Title.tsx';
import { clearDraft, readDraft, writeDraft } from './draft.ts';
import styles from './Contribute.module.css';

type Section = Schema<'CorrectionSection'>;
const SECTIONS: readonly { id: Section; name: string }[] = [
  { id: 'office', name: 'কেন্দ্র বা অফিস' },
  { id: 'intro', name: 'জেলা পরিচিতি' },
  { id: 'contact', name: 'জরুরি নম্বর' },
  { id: 'place', name: 'দেখার জায়গা বা খাবার' },
  { id: 'story', name: 'মাঠের গল্প' },
];
const STATUS: Record<Schema<'Correction'>['status'], string> = {
  pending: 'যাচাইয়ের অপেক্ষায়',
  accepted: 'গৃহীত',
  declined: 'নেওয়া হয়নি',
};
const DEMO = import.meta.env.VITE_AUTH_ADAPTER === 'mock';
const scene = { labels: 'none', glow: 1 } as const;

export function ContributePage() {
  const { slug } = useParams();
  const api = useApiClient();
  const client = useQueryClient();
  const all = useAtlasIndex();
  const mine = useMyDistrict();
  const query = atlasQueries.corrections(api);
  const sent = useQuery(query);
  const [draft, setDraft] = useState(readDraft);
  const [missing, setMissing] = useState(false);
  useStage({ size: 'off', scene });

  const district = (slug && all?.bySlug.get(slug)?.id) || draft.district || mine?.id || '';
  const [chosen, setChosen] = useState('');
  const change = (next: Partial<typeof draft>) => {
    const now = { ...draft, ...next };
    setDraft(now);
    writeDraft(now);
  };
  const send = useMutation({
    mutationFn: () =>
      api.post('/me/corrections', {
        body: { district_id: chosen || district, section: draft.section, text: draft.text.trim() },
      }),
    onSuccess: () => {
      clearDraft();
      setDraft((d) => ({ ...d, text: '' }));
      return client.invalidateQueries({ queryKey: query.queryKey });
    },
  });

  return (
    <div className={styles.contribute}>
      <Title>তথ্য জানান</Title>
      <p>ভুল দেখলে বা নতুন কিছু জানলে লিখুন। যাচাইয়ের পর যোগ হবে।</p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const empty = draft.text.trim().length < 3;
          setMissing(empty);
          if (empty) document.getElementById('text')?.focus();
          else send.mutate();
        }}
      >
        <label htmlFor="district">কোন জেলা</label>
        <select
          id="district"
          value={chosen || district}
          onChange={(e) => setChosen(e.target.value)}
        >
          {all?.atlas.divisions.map((v) => (
            <optgroup key={v.id} label={`${v.name} বিভাগ`}>
              {v.district_ids.map((id) => (
                <option key={id} value={id}>
                  {all.byId.get(id)?.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <label htmlFor="section">কোন অংশ</label>
        <select
          id="section"
          value={draft.section}
          onChange={(e) => change({ section: e.target.value as Section })}
        >
          {SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <label htmlFor="text">কী জানাতে চান</label>
        <textarea
          id="text"
          rows={5}
          maxLength={2000}
          value={draft.text}
          aria-invalid={missing}
          aria-describedby={missing ? 'text-error' : undefined}
          onChange={(e) => {
            change({ text: e.target.value });
            if (missing) setMissing(false);
          }}
        />
        {missing ? (
          <p id="text-error" className={styles.error} role="alert">
            কী জানাতে চান, লিখুন।
          </p>
        ) : null}
        {send.isError ? (
          <p className={styles.error} role="alert">
            জমা হয়নি। লেখাটি রয়ে গেছে, একটু পরে আবার চেষ্টা করুন।
          </p>
        ) : null}
        <button type="submit" className={styles.send} disabled={send.isPending}>
          {send.isPending ? 'জমা হচ্ছে' : 'জমা দিন'}
        </button>
        {send.isSuccess && !draft.text ? (
          <p className={styles.done} role="status">
            জমা হয়েছে, ধন্যবাদ।
            {DEMO ? ' এটি নমুনা সংস্করণ, তাই লেখাটি ব্র্যাকের কাছে যায়নি।' : ''}
          </p>
        ) : null}
      </form>

      {sent.data?.items.length ? (
        <section aria-labelledby="sent">
          <h2 id="sent">আমার জমা দেওয়া</h2>
          <ul className={styles.sent}>
            {sent.data.items.map((c) => (
              <li key={c.id}>
                <p>{c.text}</p>
                <small>
                  {all?.byId.get(c.district_id)?.name},{' '}
                  {SECTIONS.find((s) => s.id === c.section)?.name},{' '}
                  {formatRelativeDate(c.created_at, 'bn')}
                </small>
                <b>{STATUS[c.status]}</b>
              </li>
            ))}
          </ul>
        </section>
      ) : sent.isError ? (
        <Button kind="text" onClick={() => void sent.refetch()}>
          আগের জমাগুলো আসেনি, আবার চেষ্টা করুন
        </Button>
      ) : null}
    </div>
  );
}
