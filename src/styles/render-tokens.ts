// Pure renderer: tokens-jatra.json -> tokens.css and tokens.ts text (DESIGN-SPEC §10.8).
// No Node APIs, so the app tsconfig checks it; build-tokens.mjs (Node 24 type stripping)
// and tokens.test.ts share it.

type Dict<T = string> = Record<string, T>;
type Size = { '320': number; '390': number; tablet: number; desktop: number };
type Role = {
  size: Size;
  lh: number;
  wght: number;
  wght_dark: number;
  wdth: number | string;
  track_en?: string;
  measure?: Size;
};
type Spring = { duration_ms: number; keyframes: [number, number][] } & Dict<unknown>;
type Theme = {
  color: Dict;
  chapter: Dict<Dict>;
  risk: Dict;
  status: Dict<Dict<string | null>>;
  glass: Dict;
  elevation: Dict;
  map: Dict;
  scrim: string;
  photo: Dict;
  logo: string;
  gradient: Dict;
};

/** One @font-face (DESIGN-SPEC §10.4, Decisions 6-8); data-pipeline/fonts/subset.ts builds the file. */
export type FontFace = {
  id: string;
  family: string;
  file: string;
  source: string;
  range: string;
  /** Descriptor and instancing box: "400 600" keeps a wght range, "700" pins it. */
  font_weight: string;
  /** Descriptor and instancing box: "100%" pins wdth, "75% 100%" keeps the range. */
  font_stretch: string;
  preload?: boolean;
  budget_kb: number;
};

/** The parts of tokens-jatra.json the renderer reads. */
export type JatraTokens = {
  meta: { name: string; version: string; date: string };
  light: Theme;
  dark: Theme;
  type: {
    families: { display: string; display_en: string; text: string };
    font_face: { faces: FontFace[]; font_display: string };
    roles: Dict<Role>;
  };
  motion: {
    duration_ms: Dict<number>;
    delay_ms: Dict<number>;
    easing: Dict;
    stagger: { step_ms: number; max_items: number; duration_ms: number; easing: string };
    springs: Dict<Spring>;
  };
  space: Dict;
  size: Dict;
  radius: Dict;
  breakpoints: { compact: number; mobile: number; tablet: number; desktop: number; wide: number };
  layout: {
    gutter: { base: string; mobile: string };
    margin: { base: string; mobile: string; tablet: string; desktop: string };
    'container-max': string;
    'text-max': string;
    measure: string;
  };
  ratio: Dict;
};

/** Keys that document a token rather than carry a CSS value. */
const NOT_CSS = new Set(['gate', 'float-use', 'glyph', 'dim', 'note', 'use']);
/** gradient.door reads per-door variables, so it can't resolve on :root (see base.css). */
const NOT_ROOT_GRADIENTS = new Set(['door']);

const rem = (px: number): string => `${+(px / 16).toFixed(4)}rem`;
const decl = (name: string, value: string | number): string => `  --${name}: ${value};`;
const hex = (v: string): string => (/^#[0-9a-f]{3,8}$/i.test(v) ? v.toLowerCase() : v);

/** Theme-dependent custom properties as [name, value] pairs, in a fixed order. */
export function themeVars(t: Theme): [string, string][] {
  const out: [string, string][] = [];
  const put = (name: string, v: string | null | undefined): void => {
    if (typeof v === 'string') out.push([name, hex(v)]);
  };
  for (const [k, v] of Object.entries(t.color)) put(`color-${k}`, v);
  for (const [key, c] of Object.entries(t.chapter)) {
    put(`chapter-${key}`, c.field);
    for (const [part, v] of Object.entries(c))
      if (part !== 'field') put(`chapter-${key}-${part}`, v);
  }
  for (const [k, v] of Object.entries(t.risk)) put(`risk-${k}`, v);
  for (const [state, s] of Object.entries(t.status))
    for (const [part, v] of Object.entries(s))
      if (!NOT_CSS.has(part)) put(`status-${state}-${part}`, v);
  for (const [k, v] of Object.entries(t.glass)) if (!NOT_CSS.has(k)) put(`glass-${k}`, v);
  for (const [k, v] of Object.entries(t.elevation)) if (!NOT_CSS.has(k)) put(`elev-${k}`, v);
  for (const [k, v] of Object.entries(t.map)) put(`map-${k}`, v);
  put('scrim', t.scrim);
  for (const [k, v] of Object.entries(t.photo)) if (!NOT_CSS.has(k)) put(`photo-${k}`, v);
  for (const [k, v] of Object.entries(t.gradient))
    if (!NOT_ROOT_GRADIENTS.has(k)) put(`gradient-${k}`, v);
  return out;
}

type Range = '320' | '390' | 'tablet' | 'desktop';

function typeSizeLines(j: JatraTokens, range: Range, prev?: Range): string[] {
  const out: string[] = [];
  for (const [role, r] of Object.entries(j.type.roles)) {
    if (prev && r.size[range] === r.size[prev]) continue;
    out.push(decl(`type-${role}-size`, rem(r.size[range])));
  }
  return out;
}

function rootLines(j: JatraTokens): string[] {
  const out: string[] = ['  color-scheme: light;'];
  for (const [n, v] of themeVars(j.light)) out.push(decl(n, v));

  out.push(decl('font-display', j.type.families.display));
  out.push(decl('font-display-en', j.type.families.display_en));
  out.push(decl('font-text', j.type.families.text));
  out.push(...typeSizeLines(j, '320'));
  for (const [role, r] of Object.entries(j.type.roles)) {
    out.push(decl(`type-${role}-lh`, r.lh));
    out.push(decl(`type-${role}-wt`, r.wght));
    // display-xl is fitted per district (base.css .district-name reads --fit-*).
    if (typeof r.wdth === 'number') out.push(decl(`type-${role}-wdth`, `${r.wdth}%`));
    if (r.track_en) out.push(decl(`type-${role}-track-en`, r.track_en));
  }

  for (const [k, v] of Object.entries(j.space)) out.push(decl(`space-${k}`, v));
  for (const [k, v] of Object.entries(j.size)) out.push(decl(`size-${k}`, v));
  out.push(decl('tabbar-height', 'calc(var(--size-tabbar) + env(safe-area-inset-bottom, 0px))'));
  // Header + chapter bar + route bar + 16px breathing room (anchor jumps land below them).
  out.push(
    decl(
      'scroll-offset',
      'calc(var(--size-header) + var(--size-chapterbar) + var(--size-route) + 16px)',
    ),
  );
  for (const [k, v] of Object.entries(j.radius))
    if (!NOT_CSS.has(k)) out.push(decl(`radius-${k}`, v));
  for (const [k, v] of Object.entries(j.breakpoints)) out.push(decl(`bp-${k}`, `${v}px`));
  out.push(decl('gutter', j.layout.gutter.base));
  out.push(decl('page-margin', j.layout.margin.base));
  out.push(decl('container-max', j.layout['container-max']));
  out.push(decl('text-max', j.layout['text-max']));
  out.push(decl('measure', j.layout.measure));
  for (const [k, v] of Object.entries(j.ratio)) out.push(decl(`ratio-${k}`, v));

  for (const [k, v] of Object.entries(j.motion.easing)) out.push(decl(`ease-${k}`, v));
  for (const [k, v] of Object.entries(j.motion.duration_ms)) out.push(decl(`dur-${k}`, `${v}ms`));
  for (const [k, v] of Object.entries(j.motion.delay_ms)) out.push(decl(`delay-${k}`, `${v}ms`));
  out.push(decl('stagger-step', `${j.motion.stagger.step_ms}ms`));
  return out;
}

/** Dark overrides: only the values that differ from light (fields are identical). */
function darkLines(j: JatraTokens): string[] {
  const light = new Map(themeVars(j.light));
  const out: string[] = ['  color-scheme: dark;'];
  for (const [n, v] of themeVars(j.dark)) if (light.get(n) !== v) out.push(decl(n, v));
  for (const [role, r] of Object.entries(j.type.roles))
    if (r.wght_dark !== r.wght) out.push(decl(`type-${role}-wt`, r.wght_dark));
  return out;
}

/**
 * Motion durations under the gates (§10.5). html.lite: nothing animates (0.01ms, not 0, so
 * transitionend still fires). html.rm / prefers-reduced-motion: every duration is capped at
 * the reduced crossfade (components drop transforms under .rm; base.css does the generic part).
 */
function motionLines(j: JatraTokens, mode: 'lite' | 'rm'): string[] {
  const cap = j.motion.duration_ms['reduced-crossfade'] ?? 120;
  const out: string[] = [];
  for (const [k, v] of Object.entries(j.motion.duration_ms)) {
    if (k === 'ceiling-interactive') continue;
    out.push(decl(`dur-${k}`, mode === 'lite' ? '0.01ms' : `${Math.min(v, cap)}ms`));
  }
  for (const k of Object.keys(j.motion.delay_ms)) out.push(decl(`delay-${k}`, '0ms'));
  out.push(decl('stagger-step', '0ms'));
  return out;
}

function fontFaces(j: JatraTokens): string {
  const f = j.type.font_face;
  return f.faces
    .map((face) =>
      [
        '@font-face {',
        `  font-family: '${face.family}';`,
        '  font-style: normal;',
        `  font-weight: ${face.font_weight};`,
        `  font-stretch: ${face.font_stretch};`,
        `  font-display: ${f.font_display};`,
        `  src: url('${face.file}') format('woff2');`,
        `  unicode-range: ${face.range};`,
        '}',
      ].join('\n'),
    )
    .join('\n\n');
}

/** The full tokens.css text, byte for byte. */
export function renderTokensCss(j: JatraTokens): string {
  const block = (selector: string, lines: string[], indent = ''): string =>
    [`${indent}${selector} {`, ...lines.map((l) => indent + l), `${indent}}`].join('\n');
  const media = (q: string, selector: string, lines: string[]): string =>
    `@media ${q} {\n${block(selector, lines, '  ')}\n}`;
  const bp = j.breakpoints;
  const xl = j.type.roles['display-xl'];
  const m390 = xl?.measure?.['390'];
  const dark = darkLines(j);

  const parts = [
    `/* GENERATED by src/styles/build-tokens.mjs from docs/design-spec/tokens-jatra.json`,
    `   (${j.meta.name} ${j.meta.version}, ${j.meta.date}). Do not edit: change the JSON and rerun. */`,
    '',
    fontFaces(j),
    '',
    block(':root', rootLines(j)),
    '',
    media(`(min-width: ${bp.mobile}px)`, ':root', [
      ...typeSizeLines(j, '390', '320'),
      decl('gutter', j.layout.gutter.mobile),
      decl('page-margin', j.layout.margin.mobile),
    ]),
  ];
  if (xl && m390) {
    // 360-389: the district-name fit scales with the measure (§10.4), wdth unchanged.
    const k = +(xl.size['390'] / m390).toFixed(6);
    const gap = 390 - m390;
    parts.push(
      '',
      media(`(min-width: ${bp.mobile}px) and (max-width: 389px)`, ':root', [
        decl('type-display-xl-size', `calc((100vw - ${gap}px) * ${k})`),
      ]),
    );
  }
  parts.push(
    '',
    media(`(min-width: ${bp.tablet}px)`, ':root', [
      ...typeSizeLines(j, 'tablet', '390'),
      decl('page-margin', j.layout.margin.tablet),
    ]),
    '',
    media(`(min-width: ${bp.desktop}px)`, ':root', [
      ...typeSizeLines(j, 'desktop', 'tablet'),
      decl('size-header', 'var(--size-header-desktop)'),
      decl('size-chapterbar', 'var(--size-chapterbar-desktop)'),
      decl('page-margin', j.layout.margin.desktop),
    ]),
    '',
    '/* Dark: set by the boot script (data-theme), and for the no-JS case by the media query. */',
    block(':root[data-theme="dark"]', dark),
    '',
    // :not() with one simple selector is Chrome 1+; the plugin flags any :not() as a list.
    media(
      '(prefers-color-scheme: dark)',
      '/* stylelint-disable-next-line plugin/no-unsupported-browser-features */\n  :root:not([data-theme="light"])',
      dark,
    ),
    '',
    '/* Motion gates (§10.5): html.rm / prefers-reduced-motion cap, html.lite stops. */',
    media('(prefers-reduced-motion: reduce)', ':root', motionLines(j, 'rm')),
    '',
    block('html.rm', motionLines(j, 'rm')),
    '',
    block('html.lite', motionLines(j, 'lite')),
    '',
  );
  return parts.join('\n');
}

const firstFamily = (stack: string): string => stack.split(',')[0]?.trim() ?? stack;

/** tokens.ts: the values JS needs (motion helper, theme boot, name-fit guard). */
export function renderTokensTs(j: JatraTokens): string {
  const json = (v: unknown): string => JSON.stringify(v);
  const springs = Object.fromEntries(
    Object.entries(j.motion.springs).map(([k, s]) => [
      k,
      { durationMs: s.duration_ms, keyframes: s.keyframes },
    ]),
  );
  const lines = [
    `// GENERATED by src/styles/build-tokens.mjs from docs/design-spec/tokens-jatra.json`,
    `// (${j.meta.name} ${j.meta.version}). Do not edit: change the JSON and rerun.`,
    '',
    `export const THEMES = ['light', 'dark'] as const;`,
    `export type Theme = (typeof THEMES)[number];`,
    `export type ThemePref = Theme | 'system';`,
    '',
    `/** localStorage keys read by the boot script in index.html (DESIGN-SPEC §10.1). */`,
    `export const STORAGE = { theme: 'bd.theme', lite: 'bd.lite' } as const;`,
    '',
    `/** <meta name="theme-color"> per theme (= color.surface). */`,
    `export const themeColor = ${json({ light: j.light.color.surface, dark: j.dark.color.surface })} as const;`,
    '',
    `export const chapterKeys = ${json(Object.keys(j.light.chapter))} as const;`,
    `export type ChapterKey = (typeof chapterKeys)[number];`,
    '',
    `/** Breakpoint floors in px; media queries can't read var(), so use these literals. */`,
    `export const breakpoints = ${json(j.breakpoints)} as const;`,
    '',
    `export const durationMs = ${json(j.motion.duration_ms)} as const;`,
    `export const delayMs = ${json(j.motion.delay_ms)} as const;`,
    `export const easing = ${json(j.motion.easing)} as const;`,
    `export const stagger = ${json({
      stepMs: j.motion.stagger.step_ms,
      maxItems: j.motion.stagger.max_items,
      durationMs: j.motion.stagger.duration_ms,
      easing: j.motion.stagger.easing,
    })} as const;`,
    '',
    `/** Precomputed springs: [offset, progress] pairs for WAAPI with easing 'linear' (§10.5). */`,
    `export const springs = ${json(springs)} as const;`,
    '',
    `/** document.fonts.load() probes that set html.fonts-ok (§10.4 name-fit guard): the display`,
    ` *  face of the page language (Bangla, and English under lang=en). */`,
    `export const fontProbe = { font: ${json(`700 68px ${firstFamily(j.type.families.display)}`)}, text: 'রাজবাড়ী' } as const;`,
    `export const fontProbeEn = { font: ${json(`700 68px ${firstFamily(j.type.families.display_en)}`)}, text: 'Rajbari' } as const;`,
    '',
    `/** Font files index.html preloads (tokens.test.ts checks the <link> tags match). */`,
    `export const fontPreloads = ${json(j.type.font_face.faces.filter((x) => x.preload).map((x) => x.file))} as const;`,
    '',
  ];
  return lines.join('\n');
}
