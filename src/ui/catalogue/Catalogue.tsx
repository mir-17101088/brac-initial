import { useState, type ComponentType } from 'react';
import { setLang, useLang, type Lang } from '../../i18n/index.ts';
import type { ThemePref } from '../MenuSheet/types.ts';
import { SegmentedControl } from '../SegmentedControl/index.ts';
import { Switch } from '../Switch/index.ts';

/*
 * /__catalogue (dev and demo builds only; see ./index.ts). Mounts every `*.catalogue.tsx`
 * beside this file or in a sibling ui folder and renders each export named `…Catalogue`.
 * This is the slot: F8b's `content.catalogue.tsx` appears here with no edit to this file.
 * The page controls set the theme (html data-theme / data-theme-pref), the language and
 * Lite (html.lite). The root carries the `bd-catalogue` marker that the production build
 * check forbids (tests/build-check/no-demo-markers.mjs).
 */

type Mod = Record<string, unknown>;

const modules = import.meta.glob<Mod>(['./*.catalogue.tsx', '../*/*.catalogue.tsx'], {
  eager: true,
});

/** Every `…Catalogue` component, sorted by file path (primitives, shell, content, …). */
export const CATALOGUES: ReadonlyArray<{ name: string; Component: ComponentType }> = Object.keys(
  modules,
)
  .sort()
  .flatMap((path) =>
    Object.entries(modules[path] ?? {})
      .filter(([name, value]) => name.endsWith('Catalogue') && typeof value === 'function')
      .map(([name, value]) => ({ name, Component: value as ComponentType })),
  );

function applyTheme(pref: ThemePref): void {
  const h = document.documentElement;
  const dark =
    pref === 'dark' ||
    (pref === 'system' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  // One frame without transitions while every colour flips (§10.1, base.css).
  h.classList.add('theme-swap');
  h.setAttribute('data-theme', dark ? 'dark' : 'light');
  h.setAttribute('data-theme-pref', pref);
  window.requestAnimationFrame(() => h.classList.remove('theme-swap'));
}

function initialTheme(): ThemePref {
  const p = document.documentElement.getAttribute('data-theme-pref');
  return p === 'light' || p === 'dark' ? p : 'system';
}

export default function Catalogue() {
  const lang = useLang();
  const [theme, setTheme] = useState<ThemePref>(initialTheme);
  const [lite, setLite] = useState(() => document.documentElement.classList.contains('lite'));

  return (
    <div id="bd-catalogue" data-catalogue="bd-catalogue">
      <header
        lang="en"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          alignItems: 'flex-end',
          padding: '16px',
          borderBottom: '1px solid var(--color-rule)',
        }}
      >
        <h1 className="lbl" style={{ width: '100%' }}>
          UI catalogue ({CATALOGUES.map((c) => c.name).join(', ')})
        </h1>
        <SegmentedControl<ThemePref>
          label="Theme"
          value={theme}
          onChange={(p) => {
            setTheme(p);
            applyTheme(p);
          }}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <SegmentedControl<Lang>
          label="Language"
          value={lang}
          onChange={(l) => {
            void setLang(l);
          }}
          options={[
            { value: 'bn', label: 'বাংলা', lang: 'bn' },
            { value: 'en', label: 'English', lang: 'en' },
          ]}
        />
        <Switch
          label="Lite"
          checked={lite}
          onCheckedChange={(on) => {
            setLite(on);
            document.documentElement.classList.toggle('lite', on);
          }}
        />
      </header>
      <main id="main" tabIndex={-1}>
        {CATALOGUES.map(({ name, Component }) => (
          <Component key={name} />
        ))}
      </main>
    </div>
  );
}
