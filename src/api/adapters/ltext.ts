// LText helpers on top of F6's resolver (ARCHITECTURE §3 "Localisation shape", §7 fallback).
// Rendering stays in i18n (useLText/resolveLText); these adapt API shapes to it.
import { resolveLText, type Lang, type LText, type ResolvedText } from '../../i18n/index.ts';

export { resolveLText, type LText, type ResolvedText };

/** Runtime guard for an LText-shaped value (used on untrusted bodies such as Problem.message). */
export function isLText(v: unknown): v is LText {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as { bn?: unknown; en?: unknown };
  return typeof o.bn === 'string' && (o.en === null || typeof o.en === 'string');
}

/**
 * A plain string written in one language (learning posts: `title`/`body` + `lang`) as an
 * LText, so the UI renders it through the same resolver: Bangla UI showing an English post
 * gets `lang="en"`, and the reverse. The empty side counts as missing.
 */
export function fromPlain(text: string, lang: Lang): LText {
  return lang === 'en' ? { bn: '', en: text } : { bn: text, en: null };
}

export interface ResolvedRich {
  /** HTML in the allowed subset; render only through ui/RichText (it sanitises again). */
  html: string;
  /** Set only when the HTML is not in the UI language (a fallback). */
  lang: Lang | undefined;
}

/** LRich follows the same fallback as LText (D15). */
export function resolveLRich(lr: LText | null | undefined, uiLang: Lang): ResolvedRich {
  const r = resolveLText(lr, uiLang);
  return { html: r.text, lang: r.lang };
}

/** Whether the English side exists (e.g. to label "Bangla only" content in English mode). */
export function hasEnglish(lt: LText | null | undefined): boolean {
  return lt?.en != null && lt.en.trim() !== '';
}

/**
 * Length the way the contract counts it: Unicode code points ([...s].length), the same as
 * JSON Schema maxLength. Counters on forms use this so they agree with the server's 422.
 */
export function codePointLength(s: string): number {
  return [...s].length;
}
