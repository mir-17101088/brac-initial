import { describe, expect, it } from 'vitest';
import { renderTokensCss, renderTokensTs, themeVars, type JatraTokens } from './render-tokens.ts';

// Vitest stubs CSS imports (even ?raw), so read the files with Node fs. Typed locally:
// the app tsconfig carries no Node types on purpose.
type Fs = { readFileSync(path: URL, encoding: 'utf8'): string };
const proc = (globalThis as unknown as { process: { getBuiltinModule(id: string): unknown } })
  .process;
const fs = proc.getBuiltinModule('node:fs') as Fs;
const read = (name: string): string => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
const normalise = (s: string): string => s.replace(/\r\n/g, '\n');

const jatra = JSON.parse(read('../../docs/design-spec/tokens-jatra.json')) as JatraTokens;
const tokensCss = normalise(read('./tokens.css'));
const tokensTs = normalise(read('./tokens.ts'));
const baseCss = normalise(read('./base.css'));
const indexHtml = normalise(read('../../index.html'));
const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Custom properties declared directly in the first block whose selector line matches. */
function vars(css: string, selectorLine: string): Map<string, string> {
  const at = css.indexOf(`${selectorLine} {\n`);
  if (at < 0) throw new Error(`no block ${selectorLine}`);
  const body = css.slice(at, css.indexOf('}', at));
  const out = new Map<string, string>();
  for (const m of body.matchAll(/--([\w-]+): ([^;]+);/g)) out.set(m[1] ?? '', m[2] ?? '');
  return out;
}

const light = vars(tokensCss, ':root');
const darkAttr = vars(tokensCss, ':root[data-theme="dark"]');
const darkMedia = vars(tokensCss, '  :root:not([data-theme="light"])');
const resolve = (theme: 'light' | 'dark', name: string): string => {
  const v = (theme === 'dark' ? darkAttr.get(name) : undefined) ?? light.get(name);
  if (v === undefined) throw new Error(`--${name} is not defined for ${theme}`);
  return v;
};

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe('tokens.css and tokens.ts', () => {
  it('match docs/design-spec/tokens-jatra.json (run pnpm tokens)', () => {
    expect(tokensCss).toBe(renderTokensCss(jatra));
    expect(tokensTs).toBe(renderTokensTs(jatra));
  });

  it('give every dark role its dark value, in the attribute and the no-JS media block', () => {
    expect([...darkMedia]).toEqual([...darkAttr]);
    for (const [name, value] of themeVars(jatra.dark)) expect(resolve('dark', name)).toBe(value);
    for (const [name, value] of themeVars(jatra.light)) expect(resolve('light', name)).toBe(value);
    expect(tokensCss).toContain('color-scheme: dark;');
  });

  it('keeps chapter fields, on-field text, boxes and deeps identical in both themes', () => {
    for (const [key, c] of Object.entries(jatra.light.chapter)) {
      for (const part of ['field', 'text', 'box', 'numeral', 'deep']) {
        expect(jatra.dark.chapter[key]?.[part], `${key}.${part}`).toBe(c[part]);
      }
      expect(darkAttr.has(`chapter-${key}`)).toBe(false);
    }
  });

  it('applies the dark display weights and leaves text weights alone', () => {
    expect(light.get('type-door-wt')).toBe('650');
    expect(darkAttr.get('type-door-wt')).toBe('610');
    expect(darkAttr.get('type-display-xl-wt')).toBe('660');
    expect(darkAttr.has('type-body-wt')).toBe(false);
  });

  it('caps durations under reduced motion and stops them under lite', () => {
    expect(vars(tokensCss, 'html.rm').get('dur-odometer')).toBe('120ms');
    expect(vars(tokensCss, 'html.rm').get('dur-press')).toBe('120ms');
    expect(vars(tokensCss, 'html.lite').get('dur-door-wipe')).toBe('0.01ms');
  });
});

describe('contrast of the compiled tokens (DESIGN-SPEC §10.3)', () => {
  for (const theme of ['light', 'dark'] as const) {
    const c = (name: string): string => resolve(theme, name);
    it(`${theme}: text roles pass 4.5:1 on surface, raised and high`, () => {
      for (const ground of ['color-surface', 'color-surface-raised', 'color-surface-high']) {
        for (const ink of ['color-ink', 'color-ink-muted', 'color-magenta-ink', 'color-link']) {
          expect(contrast(c(ink), c(ground)), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const key of Object.keys(jatra.light.chapter)) {
          const ink = `chapter-${key}-ink`;
          expect(contrast(c(ink), c(ground)), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast(c('color-on-ink'), c('color-ink'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c('color-on-deep'), c('color-surface-deep'))).toBeGreaterThanOrEqual(4.5);
      for (const key of Object.keys(jatra.light.chapter)) {
        const on = contrast(c(`chapter-${key}-text`), c(`chapter-${key}`));
        // R3: white on magenta is 4.25 and only used at 24px+ (large text, 3:1).
        expect(on, `chapter-${key}-text`).toBeGreaterThanOrEqual(key === 'brac' ? 3 : 4.5);
      }
    });

    it(`${theme}: edges pass 3:1 and the two-tone focus ring passes on every ground`, () => {
      expect(contrast(c('color-rule'), c('color-surface'))).toBeGreaterThanOrEqual(3);
      const grounds = [
        'color-surface',
        'color-surface-raised',
        'color-surface-high',
        'color-surface-deep',
        'color-ink',
        'color-magenta',
        'color-sand',
        ...Object.keys(jatra.light.chapter).flatMap((k) => [`chapter-${k}`, `chapter-${k}-tint`]),
      ];
      for (const g of grounds) {
        const best = Math.max(
          contrast(c('color-focus-ring'), c(g)),
          contrast(c('color-focus-halo'), c(g)),
        );
        expect(best, `focus ring on ${g}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

describe('brand rules in CSS', () => {
  it('has no radius but 0 and the radio dot', () => {
    for (const css of [tokensCss, baseCss]) {
      for (const m of stripComments(css).matchAll(/border(?:-[a-z-]+)?-radius:\s*([^;]+);/g)) {
        expect(['0', 'var(--radius-none)', 'var(--radius-radio)']).toContain(m[1]);
      }
    }
  });

  it('has one shadow token, and box-shadow in base.css only for the focus halo', () => {
    const code = stripComments(baseCss);
    expect(code).not.toMatch(/text-shadow|drop-shadow|gradient\(/);
    for (const m of code.matchAll(/box-shadow:\s*([^;]+);/g)) {
      expect(m[1]).toMatch(
        /^(none|(inset )?0 0 0 var\(--size-focus-halo\) var\(--color-focus-halo\))$/,
      );
    }
    const shadows = stripComments(tokensCss).match(/rgba\(0,0,0,\.16\)/g) ?? [];
    expect(shadows).toHaveLength(1); // --elev-float, light only
  });

  it('uses only the listed gradients (route, scrim)', () => {
    const names = [...stripComments(tokensCss).matchAll(/--([\w-]+): linear-gradient/g)].map(
      (m) => m[1],
    );
    expect(new Set(names)).toEqual(new Set(['scrim', 'gradient-route', 'gradient-scrim']));
  });
});

describe('boot script in index.html (§10.1)', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? '';
  // Runs our own inline boot script (read from index.html) the way the browser would.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const compile = (): (() => void) => new Function(script) as () => void;

  it('is inline, in <head>, before any stylesheet or module script', () => {
    expect(script).toContain("'bd.theme'");
    const head = indexHtml.slice(0, indexHtml.indexOf('</head>'));
    expect(head.indexOf('<script>')).toBeGreaterThan(0);
    expect(head).not.toMatch(/rel="stylesheet"[\s\S]*<script>/);
    const preloads = [...head.matchAll(/rel="preload" href="([^"]+)" as="font"/g)].map((m) => m[1]);
    expect(preloads).toEqual(['/fonts/anek-bangla.woff2']);
  });

  it('is ES5 for Chrome 84 and old parsers', () => {
    expect(script).not.toMatch(/=>|`|\?\.|\?\?|\b(let|const|class)\b/);
    expect(compile).not.toThrow();
  });

  it('sets the theme, the pref and the gates', () => {
    const html = document.documentElement;
    html.className = '';
    localStorage.setItem('bd.theme', JSON.stringify({ p: 'light', at: 1 }));
    compile()();
    expect(html.getAttribute('data-theme')).toBe('light');
    expect(html.getAttribute('data-theme-pref')).toBe('light');
    localStorage.setItem('bd.theme', 'not json');
    localStorage.setItem('bd.lite', '1');
    compile()();
    expect(html.getAttribute('data-theme-pref')).toBe('dark'); // night unless someone chose otherwise
    expect(html.classList.contains('lite')).toBe(true);
    expect(html.classList.contains('glass')).toBe(false);
    localStorage.clear();
  });
});
