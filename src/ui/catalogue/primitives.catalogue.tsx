import { useState, type ReactNode } from 'react';
import { Button } from '../Button/index.ts';
import { Chip, ChipGroup } from '../Chip/index.ts';
import { FileUploader, UploadItem } from '../FileUploader/index.ts';
import {
  CheckboxField,
  ErrorSummary,
  ReadOnlyList,
  SelectField,
  TextAreaField,
  TextField,
} from '../FormField/index.ts';
import { IconButton } from '../IconButton/index.ts';
import { LayerChip, LayersButton } from '../LayerChip/index.ts';
import { OptionCardGroup } from '../OptionCard/index.ts';
import { SegmentedControl } from '../SegmentedControl/index.ts';
import { StatusBadge, type BadgeStatus } from '../StatusBadge/index.ts';
import { Stepper, StepperRail } from '../Stepper/index.ts';
import { Switch } from '../Switch/index.ts';
import { Tag } from '../Tag/index.ts';
import { TextButton, TextLink } from '../TextLink/index.ts';

/*
 * F8a's states for the /__catalogue route (F8c mounts it) and the visual check against the
 * Components2/Components4 sheets. Sample copy is from DESIGN-SPEC §4; nothing here ships in
 * a feature bundle.
 */

function Section({
  title,
  children,
  field,
}: {
  title: string;
  children: ReactNode;
  field?: string;
}) {
  return (
    <section
      style={{
        padding: '24px 16px',
        borderTop: '1px solid var(--color-rule-light)',
        ...(field ? { background: `var(--chapter-${field})` } : {}),
      }}
      aria-label={title}
    >
      <h2 lang="en" className="lbl" style={{ marginBottom: 12, color: 'inherit' }}>
        {title}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
        {children}
      </div>
    </section>
  );
}

/** Chip rails are full bleed: they carry the page gutter as padding. */
function Bleed({ children }: { children: ReactNode }) {
  return <div style={{ alignSelf: 'stretch', margin: '0 -16px', minWidth: 0 }}>{children}</div>;
}

const STATUSES: BadgeStatus[] = [
  'draft',
  'submitted',
  'returned',
  'approved',
  'rejected',
  'withdrawn',
  'overdue',
];

type Kind = 'error' | 'update' | 'new' | 'office';

export function PrimitivesCatalogue() {
  const [lang, setLangValue] = useState<'bn' | 'en'>('bn');
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [lite, setLite] = useState(false);
  const [kind, setKind] = useState<Kind | undefined>('error');
  const [chip, setChip] = useState('sadar');
  return (
    <div style={{ maxWidth: 480 }}>
      <Section title="Buttons">
        <Button icon="arrow-r" full>
          জেলা দেখুন
        </Button>
        <Button variant="secondary">আবার চেষ্টা করুন</Button>
        <Button href="https://brac.net" external variant="secondary">
          ব্র্যাক ওয়েবসাইট
        </Button>
        <Button loading full>
          পাঠান
        </Button>
        <Button disabled>পাঠান</Button>
        <Button variant="secondary" size="header">
          সাইন ইন
        </Button>
      </Section>
      <Section title="Buttons on fields (cyan, teal)" field="you">
        <Button field="you" icon="arrow-r" full>
          পরের ধাপ
        </Button>
      </Section>
      <Section title="" field="district">
        <Button field="district" icon="arrow-r">
          জেলা দেখুন
        </Button>
      </Section>
      <Section title="Icon buttons">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <IconButton icon="menu" label="মেনু" />
          <IconButton icon="copy" kind="content" label="ঠিকানা কপি করুন" />
          <IconButton icon="phone" kind="call" label="কল করুন" />
          <IconButton icon="layers" kind="map" label="স্তর" />
          <IconButton icon="layers" kind="map" label="স্তর" pressed />
          <IconButton icon="locate" kind="map" label="আমার অবস্থান" busy />
          <IconButton icon="plus" kind="map" label="কাছে যান" disabled />
          <IconButton icon="back" kind="map" glass={false} label="ফিরে যান" />
        </div>
      </Section>
      <Section title="Links">
        <TextLink href="/districts">সব জেলা দেখুন</TextLink>
        <TextLink href="https://dcrajbari.gov.bd" external>
          জেলা প্রশাসনের ওয়েবসাইট
        </TextLink>
        <p>
          বিস্তারিত জানতে{' '}
          <TextLink href="/help" inline>
            সহায়তা পাতা
          </TextLink>{' '}
          দেখুন।
        </p>
        <TextLink href="/report" small>
          ভুল জানান
        </TextLink>
        <TextButton>আবার চেষ্টা করুন</TextButton>
      </Section>
      <Section title="Chips">
        <Bleed>
          <ChipGroup label="উপজেলা">
            {[
              ['sadar', 'রাজবাড়ী সদর', 11],
              ['pangsha', 'পাংশা', 4],
              ['baliakandi', 'বালিয়াকান্দি', 3],
            ].map(([v, l, n]) => (
              <Chip key={v} count={n} selected={chip === v} onClick={() => setChip(String(v))}>
                {l}
              </Chip>
            ))}
            <Chip select>সেকশন</Chip>
            <Chip disabled>শীঘ্রই</Chip>
          </ChipGroup>
        </Bleed>
        <Bleed>
          <ChipGroup label="স্তর">
            <LayerChip type="branch" selected>
              শাখা
            </LayerChip>
            <LayerChip type="area">এরিয়া অফিস</LayerChip>
            <LayerChip type="aarong" selected>
              আড়ং
            </LayerChip>
            <LayersButton />
          </ChipGroup>
        </Bleed>
      </Section>
      <Section title="Tags and status">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Tag>শিক্ষা</Tag>
          <Tag variant="new">নতুন</Tag>
          <Tag variant="sample">নমুনা</Tag>
          <Tag lang="en" swatch="var(--color-magenta)">
            BCUP
          </Tag>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {STATUSES.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>
      <Section title="Switch and segmented">
        <div style={{ width: '100%' }}>
          <Switch
            label="ডেটা সাশ্রয়"
            meta="ছবি ট্যাপ করলে লোড হবে"
            checked={lite}
            onCheckedChange={setLite}
          />
          <Switch label="ইমেইলে জানান" checked />
          <Switch label="উপজেলার নাম" checked={false} disabled />
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SegmentedControl
            label="ভাষা"
            value={lang}
            onChange={setLangValue}
            options={[
              { value: 'bn', label: 'বাংলা' },
              { value: 'en', label: 'English', lang: 'en' },
            ]}
          />
          <SegmentedControl
            label="থিম"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: 'সিস্টেম' },
              { value: 'light', label: 'হালকা' },
              { value: 'dark', label: 'গাঢ়' },
            ]}
          />
        </div>
      </Section>
      <Section title="OptionCard on the cyan field + stepper" field="you">
        <form noValidate style={{ width: '100%' }}>
          <OptionCardGroup<Kind>
            legend="মতামতের ধরন"
            legendSize="title"
            required
            before={<Stepper step={1} total={3} field="you" />}
            field="you"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'error', label: 'ভুল/অসংগতি রিপোর্ট করুন' },
              { value: 'update', label: 'আপডেটের প্রস্তাব দিন' },
              { value: 'new', label: 'নতুন তথ্য যোগ করুন' },
              { value: 'office', label: 'অফিস তথ্যের আপডেট', disabled: true },
            ]}
          />
        </form>
      </Section>
      <Section title="Form fields">
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Stepper step={2} total={3} onBack={() => undefined} />
          <ErrorSummary
            errors={[
              { id: 'cat-details', label: 'বিস্তারিত তথ্য', message: 'অন্তত ২০ অক্ষর লিখুন' },
              { id: 'cat-source', label: 'তথ্যসূত্র / লিংক', message: 'সঠিক লিংক দিন' },
            ]}
          />
          <SelectField
            label="প্রযোজ্য সেকশন"
            required
            hint="যে অংশ থেকে এসেছেন, সেটি আগে থেকে বাছা"
            defaultValue="map"
            options={[
              { value: 'map', label: 'মানচিত্রে দেখি : ব্র্যাক অফিস ও প্রতিষ্ঠান' },
              { value: 'other', label: 'অন্যান্য' },
            ]}
          />
          <TextAreaField
            id="cat-details"
            label="বিস্তারিত তথ্য"
            required
            hint="কী ভুল বা কী নতুন, তা লিখুন"
            maxChars={2000}
            error="অন্তত ২০ অক্ষর লিখুন"
            defaultValue="ফোন নম্বর"
          />
          <TextAreaField
            label="বিস্তারিত তথ্য"
            maxChars={2000}
            defaultValue={'রাজবাড়ী সদর শাখার ফোন নম্বর। '.repeat(65)}
          />
          <TextField id="cat-source" label="তথ্যসূত্র / লিংক" type="url" />
          <TextField label="তথ্যসূত্র / লিংক" type="url" defaultValue="https://dcrajbari.gov.bd" />
          <TextField
            label="তথ্যসূত্র / লিংক"
            type="url"
            error="সঠিক লিংক দিন, যেমন https://…"
            defaultValue="dcrajbari"
          />
          <TextField label="পিন" disabled defaultValue="১২৩৪৫" />
          <CheckboxField
            label="ছবিতে থাকা মানুষের সম্মতি নেওয়া হয়েছে"
            required
            hint="শিশু বা ঝুঁকিতে থাকা মানুষের ক্ষেত্রে ছদ্মনাম ব্যবহার করুন"
          />
          <CheckboxField label="ছবিতে থাকা মানুষের সম্মতি নেওয়া হয়েছে" required defaultChecked />
          <CheckboxField
            label="ছবিতে থাকা মানুষের সম্মতি নেওয়া হয়েছে"
            required
            error="পাঠানোর আগে সম্মতি নিশ্চিত করুন"
          />
          <ReadOnlyList
            items={[
              { term: 'নাম', value: '[নাম]' },
              { term: 'পিন', value: '[পিন]' },
              { term: 'ইমেইল', value: '[email]', lang: 'en' },
            ]}
          />
          <StepperRail
            steps={['মতামতের ধরন', 'বিস্তারিত', 'জমা দেওয়ার আগে দেখে নিন']}
            current={2}
            onSelect={() => undefined}
          />
        </div>
      </Section>
      <Section title="Uploader">
        <div style={{ width: '100%' }}>
          <FileUploader onFiles={() => undefined}>
            <UploadItem name="IMG_2024_0412.jpg" state="queued" onRemove={() => undefined} />
            <UploadItem name="IMG_2024_0413.jpg" state="resizing" onRemove={() => undefined} />
            <UploadItem
              name="IMG_2024_0414.jpg"
              state="uploading"
              progress={45}
              onRemove={() => undefined}
            />
            <UploadItem
              name="IMG_2024_0415_rajbari_sadar_branch.jpg"
              state="done"
              detail="১.২ MB"
              onRemove={() => undefined}
            />
            <UploadItem
              name="VID_2024_0101.mp4"
              state="failed"
              failure="tooLarge"
              onRemove={() => undefined}
            />
            <UploadItem
              name="report-draft.pdf"
              kind="file"
              state="failed"
              failure="network"
              onRetry={() => undefined}
              onRemove={() => undefined}
            />
          </FileUploader>
        </div>
      </Section>
    </div>
  );
}
