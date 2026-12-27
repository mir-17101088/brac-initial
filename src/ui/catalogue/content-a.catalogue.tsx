import { useState, type ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { chapterKeys, type ChapterKey } from '../../styles/tokens.ts';
import { ChapterBar, type ChapterBarItem } from '../ChapterBar/index.ts';
import { ChapterOpener } from '../ChapterOpener/index.ts';
import { Chip } from '../Chip/index.ts';
import { DistrictHero } from '../DistrictHero/index.ts';
import { DistrictMark, type DistrictMarkTone } from '../DistrictMark/index.ts';
import { DistrictName, type NameFit } from '../DistrictName/index.ts';
import { DistrictTile } from '../DistrictTile/index.ts';
import { FactCard } from '../FactCard/index.ts';
import { Odometer } from '../Odometer/index.ts';
import { RichText } from '../RichText/index.ts';
import { RouteBar } from '../RouteBar/index.ts';
import { SectionHeader } from '../SectionHeader/index.ts';
import { StatRow, StatTriplet } from '../Stats/index.ts';
import { TextButton } from '../TextLink/index.ts';
import { WaffleChart } from '../WaffleChart/index.ts';
// Never inlined as a data: URL, so it is a page-origin image that RichText's media rule keeps.
// eslint-disable-next-line boundaries/no-unknown-dependencies -- a Vite asset query, not a module
import STANDIN_WIDE_URL from './standin-wide.svg?no-inline';

/*
 * F8b-a's content states for /__catalogue (F8c's glob mounts every `…Catalogue` export) and
 * the visual check against the DistrictA/B/C and Components boards. Copy and figures are the
 * DistrictA board's (Rajbari fixture: mark path, name fit); the hero photo is a flat
 * stand-in, labelled as such. Nothing here ships in a feature bundle.
 */

const RAJBARI =
  'M41.5 45.8l0.4 2.5 4.4-0.2 2 1 1-0.4 1.2-0.9-0.2-1-2.4-2 0.4-2.7-1.1-3.1 1.2-0.7 0.5 1.2 1.8 0-0.1-1.2 0.8-0.4 2.7-0.1 0.3-3 2-1.2 2.8 1.3 0.8-0.5-1.4-1.8-0.2-2.4-5.4-5.3-1-3.7-3.6-0.3-3.1 2.4-4 0.5-1.5-0.8-1.7 0.8-4.7-0.4-0.9 0.7-2.7-1-2.4 0-6.3-3.2-5.9-4.4-1.4-2.1-2.6-0.6-1.7 7.3-1.5 1.3-0.6 5.8-1.8 0.7 1 0.5-0.8 2.1-1.8 1.2 1.4 0.8 1.2 3 2.6 2.2 0.1 1.3 2.3 0.6 1.2-1.2 2.8-0.6 3.2 3-0.1 1.8 3.2 0.5 1.3 1.1-1.1 3.3 2.3 1.6 0.8-1.2 1.1 0.3 2.8 3 0.7-1.3-1.1-0.6 0.7-1.6 1.4-0.1 0-1.2 2.8 1.1 1.3-1.4 0.9 1.5 1.8 0.5 1.8-0.3 1-2.1z';

const FIT_NONE: NameFit = {
  wdth: { compact: 100, mobile: 100, tablet: 100, desktop: 100 },
  size: { compact: null, mobile: null, tablet: null, desktop: null },
};
/** চাঁপাইনবাবগঞ্জ (fixture 70): the tightest Bangla fit. */
const FIT_LONG: NameFit = {
  wdth: { compact: 76, mobile: 76, tablet: 88, desktop: 76 },
  size: { compact: null, mobile: null, tablet: null, desktop: null },
};

const CHAPTERS: ChapterBarItem[] = [
  { key: 'district', label: 'জেলা পরিচিতি', href: '#cat-ch1' },
  { key: 'brac', label: 'ব্র্যাক এই জেলায়', href: '#cat-ch2' },
  { key: 'context', label: 'প্রেক্ষাপট', href: '#cat-ch3' },
  { key: 'visit', label: 'যাওয়ার আগে', href: '#cat-ch4' },
  { key: 'you', label: 'আপনার অংশ', href: '#cat-ch5' },
];

const DOOR_INDEX: Record<ChapterKey, { label: string; href: string }[]> = {
  district: [
    { label: 'সংক্ষেপে জেলার কথা', href: '#cat-intro' },
    { label: 'একনজরে ব্র্যাক', href: '#cat-glance' },
  ],
  brac: [
    { label: 'মানচিত্রে দেখি : ব্র্যাক অফিস ও প্রতিষ্ঠান', href: '#cat-map' },
    { label: 'ব্র্যাক কর্মসূচি, প্রকল্প ও প্রতিবেদন', href: '#cat-programmes' },
    { label: 'স্যার ফজলে হাসান আবেদ মূল্যবোধ পুরস্কার বিজয়ী', href: '#cat-award' },
  ],
  context: [{ label: 'জেলার এনজিও', href: '#cat-ngos' }],
  visit: [],
  you: [{ label: 'আমার দেখা', href: '#cat-footprint' }],
};

/** A flat 3:4 stand-in for the hero photo (no photo ships with the repo). */
const PHOTO_STANDIN =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#7d8a86"/><rect y="230" width="300" height="70" fill="#a9b3a6"/><rect y="300" width="300" height="100" fill="#5f6b5c"/></svg>',
  );

/** Absolute, so the sample reads like CMS HTML from the media origin (the page here). */
const STANDIN_WIDE = new URL(STANDIN_WIDE_URL, window.location.href).href;

const BLOG =
  '<p>সকালে <strong>পদ্মার চরে</strong> ব্র্যাকের স্বাস্থ্যকর্মীরা নৌকায় রওনা দিলেন। ' +
  'বিস্তারিত <a href="https://www.brac.net/">ব্র্যাকের ওয়েবসাইটে</a>; প্রশ্ন থাকলে ' +
  '<a href="mailto:info@brac.net">ইমেইল করুন</a>।</p>' +
  '<h3>চরের পথে</h3><p>পানি নামলে পথ বদলায়, তাই প্রতিবার <em>নতুন করে</em> পথ খুঁজতে হয়।</p>' +
  '<figure><img src="{IMG}" alt="চরের পথের জায়গা (নমুনা ছবি)" width="600" height="400">' +
  '<figcaption>ছবি: নমুনা</figcaption></figure>' +
  '<h4>যা যা লাগে</h4><ul><li>ওষুধের বাক্স</li><li>ওজন মাপার যন্ত্র</li></ul>' +
  '<ol><li>নিবন্ধন</li><li>পরীক্ষা</li><li>পরামর্শ</li></ol>' +
  '<blockquote><p>চর থেকে হাসপাতালে যেতে আগে সারাদিন লাগত।</p></blockquote>' +
  // Hostile bits the sanitiser must remove (they never render).
  '<p onclick="alert(1)">ক্লিক-হ্যান্ডলার মুছে যায়; <a href="javascript:alert(1)">এই লিংক</a> লেখা হয়ে যায়।</p>' +
  '<script>alert(1)</script><img src="https://evil.example/x.webp" alt="">';

function Section({
  title,
  children,
  field,
  pad = true,
}: {
  title: string;
  children: ReactNode;
  field?: ChapterKey;
  pad?: boolean;
}) {
  return (
    <section
      aria-label={title}
      style={{
        padding: pad ? '24px 16px' : '24px 0',
        borderTop: '1px solid var(--color-rule-light)',
        ...(field
          ? { background: `var(--chapter-${field})`, color: `var(--chapter-${field}-text)` }
          : {}),
      }}
    >
      <h2
        lang="en"
        className="lbl"
        style={{ marginBottom: 12, color: 'inherit', padding: pad ? 0 : '0 16px' }}
      >
        {title}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>{children}</div>
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p lang="en" className="meta" style={{ color: 'var(--color-ink-muted)' }}>
      {children}
    </p>
  );
}

const TONES: DistrictMarkTone[] = ['district', 'ink', 'outline'];

export function ContentACatalogue() {
  useLang();
  const [visited, setVisited] = useState(false);
  const [active, setActive] = useState(0);
  const [odoRun, setOdoRun] = useState(0);
  const visitedChip = (
    <Chip selected={visited} onClick={() => setVisited((v) => !v)}>
      গিয়েছি
    </Chip>
  );

  return (
    <div>
      <Section
        title="DistrictHero: photo, visited toggle, stats (branch odometer), date"
        pad={false}
      >
        <DistrictHero
          name="রাজবাড়ী"
          nameFit={FIT_NONE}
          markPath={RAJBARI}
          division={{ label: 'ঢাকা বিভাগ', href: '#cat-division' }}
          tagline="পদ্মাকূলের ঐতিহ্য ও সম্ভাবনাময় কৃষিভূমি"
          photo={
            <img
              src={PHOTO_STANDIN}
              alt="জেলার মুখচ্ছবির জায়গা (নমুনা)"
              width={300}
              height={400}
            />
          }
          visited={visitedChip}
          stats={{ upazilas: 5, branches: 35, areaKm2: 1129 }}
          odometerKey={`catalogue:${odoRun}`}
          updatedAt="2026-09-26T16:25:00+06:00"
        />
      </Section>

      <Section
        title="DistrictHero: no photo (teal field, white mark 120), long fitted name, pending area"
        pad={false}
      >
        <DistrictHero
          name="চাঁপাইনবাবগঞ্জ"
          nameFit={FIT_LONG}
          markPath={RAJBARI}
          division={{ label: 'রাজশাহী বিভাগ', href: '#cat-division' }}
          tagline={null}
          photo={null}
          stats={{ upazilas: 5, branches: 41, areaKm2: 3029 }}
          statClassNames={{ areaKm2: 'pending' }}
          updatedAt={null}
        />
      </Section>

      <Section title="DistrictHero: content coming (no tagline, no stats)" pad={false}>
        <DistrictHero name="মাগুরা" markPath={RAJBARI} photo={null} stats={null} />
      </Section>

      <Section title="RouteBar: 5 chapters, filled 1-5; 3 chapters" pad={false}>
        {[1, 2, 3, 4, 5].map((n) => (
          <RouteBar key={n} chapters={chapterKeys} filled={n} />
        ))}
        <RouteBar chapters={['district', 'brac', 'you']} filled={2} />
      </Section>

      <Section
        title="ChapterBar: 5 chapters (tap to move the indicator); 3 chapters renumbered"
        pad={false}
      >
        <ChapterBar
          chapters={CHAPTERS}
          active={active}
          onSelect={(i, e) => {
            e.preventDefault();
            setActive(i);
          }}
        />
        <ChapterBar
          chapters={[CHAPTERS[0]!, CHAPTERS[1]!, CHAPTERS[4]!]}
          active={2}
          onSelect={(_, e) => e.preventDefault()}
        />
      </Section>

      <Section
        title="ChapterOpener: the five doors (renumbered by position), with and without an index"
        pad={false}
      >
        {CHAPTERS.map((c, i) => (
          <ChapterOpener
            key={c.key}
            chapter={c.key}
            number={i + 1}
            title={c.label}
            id={`cat-ch${i + 1}`}
            index={DOOR_INDEX[c.key]}
          >
            {i === 0 ? (
              <div style={{ padding: '40px 16px 0' }}>
                <SectionHeader level={3} id="cat-intro" title="সংক্ষেপে জেলার কথা" />
                <FactCard
                  facts={[
                    {
                      id: 'rivers',
                      label: 'প্রধান নদী',
                      value: '৬টি',
                      detail: 'পদ্মা, গড়াই, চন্দনা, চত্রা, হড়াই ও কুমার',
                    },
                    {
                      id: 'est',
                      label: 'পূর্ণাঙ্গ জেলা',
                      value: '১৯৮৪',
                      detail: '১ মার্চ, গোয়ালন্দ মহকুমা নিয়ে',
                    },
                    { id: 'live', label: 'প্রধান জীবিকা', value: 'কৃষি' },
                  ]}
                />
              </div>
            ) : null}
          </ChapterOpener>
        ))}
      </Section>

      <Section title="SectionHeader: h3 + sub, h4, before a photo">
        <SectionHeader level={3} title="প্রতিবেশী জেলা" sub="সীমানা ঘেঁষা ছয়টি জেলা" />
        <SectionHeader level={4} title="উপজেলাভিত্তিক শাখা" />
        <SectionHeader level={3} title="ছবি ও গল্প" beforePhoto />
      </Section>

      <Section title="SectionHeader on a chapter field (onField)" field="brac">
        <SectionHeader level={3} title="ব্র্যাক কর্মসূচি" sub="চলমান ১২টি কর্মসূচি" onField />
      </Section>

      <Section title="FactCard: 2 facts; other chapter ink, odd last spans">
        <FactCard
          facts={[
            { label: 'আয়তন', value: '~১,১২৯ বর্গ কিমি' },
            { label: 'উপজেলা', value: '৫টি' },
          ]}
        />
        <FactCard
          chapter="context"
          facts={[
            { label: 'এনজিও', value: '৪৫টি' },
            { label: 'স্কুল', value: '৩১২টি' },
            { label: 'হাসপাতাল', value: '৯টি', detail: 'সরকারি ও বেসরকারি' },
          ]}
        />
      </Section>

      <Section title="StatTriplet: BRAC figure magenta, wide estimate, pending cell, missing cell">
        <StatTriplet
          items={[
            { id: 'u', label: 'উপজেলা', value: '৫টি' },
            { id: 'b', label: 'ব্র্যাক শাখা', value: '৩৫টি', brac: true },
            { id: 'a', label: 'বর্গ কিলোমিটার', value: '~৩,০২৯', className: 'pending' },
          ]}
        />
        <StatTriplet
          aria-label="দুটি পরিসংখ্যান"
          items={[
            { id: 'u', label: 'উপজেলা', value: '৯টি' },
            { id: 'b', label: 'ব্র্যাক শাখা', value: '৬৯টি', brac: true },
          ]}
        />
      </Section>

      <Section title="StatRow (একনজরে ব্র্যাক) and WaffleChart">
        <SectionHeader level={3} id="cat-glance" title="একনজরে ব্র্যাক" />
        <StatRow
          items={[
            { id: 'staff', label: 'মোট ব্র্যাককর্মী', value: '৫৫০+' },
            { id: 'prog', label: 'চলমান কর্মসূচি', value: '১২টি' },
            { id: 'part', label: 'মোট অংশগ্রহণকারী', value: '৩.৫ লাখ' },
          ]}
        />
        <WaffleChart
          women={82}
          style={{ marginTop: 16 }}
          caption={
            <>
              প্রতি ১০০ জন অংশগ্রহণকারীর মধ্যে <strong>৮২ জন নারী</strong>
            </>
          }
        />
      </Section>

      <Section title="StatRow + split bar (WaffleChart variant bar), with and without other">
        <StatRow
          items={[
            { id: 'staff', label: 'মোট ব্র্যাককর্মী', value: '৫৫০+' },
            { id: 'part', label: 'মোট অংশগ্রহণকারী', value: '৩.৫ লাখ' },
          ]}
        />
        <WaffleChart women={82} variant="bar" style={{ marginTop: -4 }} />
        <WaffleChart women={70.2} other={1.4} variant="bar" />
      </Section>

      <Section title="WaffleChart: with other (D18), no caption; missing data renders nothing">
        <WaffleChart women={70.2} other={1.4} />
        <WaffleChart women={Number.NaN} />
        <Note>(missing: nothing above this line)</Note>
      </Section>

      <Section title="Odometer: rolls once per session key; tap to replay with a new key">
        <StatTriplet
          items={[
            {
              id: 'odo',
              label: 'ব্র্যাক শাখা',
              value: <Odometer key={odoRun} text="১,১২৯" sessionKey={`catalogue-odo:${odoRun}`} />,
              brac: true,
            },
          ]}
        />
        <TextButton onClick={() => setOdoRun((n) => n + 1)}>আবার চালান</TextButton>
      </Section>

      <Section title="DistrictTile: grid (current, branch counts, meta) and the neighbour rail">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          <DistrictTile href="#cat-t1" name="রাজবাড়ী" markPath={RAJBARI} branches={35} current />
          <DistrictTile href="#cat-t2" name="ফরিদপুর" markPath={RAJBARI} branches={49} />
          <DistrictTile href="#cat-t3" name="চাঁপাইনবাবগঞ্জ" markPath={RAJBARI} branches={1} />
          <DistrictTile href="#cat-t4" name="মাগুরা" markPath={RAJBARI} meta="৪টি উপজেলা" />
        </div>
        <ul
          style={{
            display: 'flex',
            gap: 8,
            overflowX: 'auto',
            margin: '0 -16px',
            padding: '0 16px',
          }}
        >
          {['ফরিদপুর', 'মানিকগঞ্জ', 'পাবনা', 'কুষ্টিয়া', 'ঝিনাইদহ', 'মাগুরা'].map((n, i) => (
            <li key={n} style={{ flex: 'none' }}>
              <DistrictTile
                href={`#cat-n${i}`}
                name={n}
                markPath={RAJBARI}
                branches={[49, 36, 69, 47, 44, 24][i]}
                rail
              />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="DistrictMark: tones and sizes (44, 56, 96); white on the field">
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          {TONES.map((tone) => (
            <DistrictMark key={tone} path={RAJBARI} size={56} tone={tone} />
          ))}
          <DistrictMark path={RAJBARI} size={44} tone="ink" />
          <DistrictMark path={RAJBARI} size={96} tone="district" />
          <span style={{ background: 'var(--chapter-district)', padding: 8 }}>
            <DistrictMark path={RAJBARI} size={56} tone="white" />
          </span>
        </div>
      </Section>

      <Section title="DistrictName as h2 (fitted)">
        <DistrictName as="h2" name="চাঁপাইনবাবগঞ্জ" fit={FIT_LONG} />
      </Section>

      <Section title="RichText: cleaned CMS body (the onclick, javascript: link, script and foreign image are removed)">
        <RichText html={BLOG.replace('{IMG}', STANDIN_WIDE)} mediaOrigin={window.location.origin} />
      </Section>
    </div>
  );
}
