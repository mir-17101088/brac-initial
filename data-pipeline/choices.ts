// Working choices for BRAC's open questions (PROGRESS Decision 12). Each one is read in one
// place in the pipeline. When BRAC answers, change the value here and run
// `corepack pnpm data:build`: the fixtures, reports and placeholders.json follow.
// docs/handoff/BRAC-QUESTIONS.md lists every question, its working choice and where it lives
// (some answers are a value in BRAC's own files rather than a choice here).

export const CHOICES = {
  /**
   * Counts include CSPs: every branch or office figure (home 3,316, district and division
   * counts) counts branches and CSPs together (3,182 + 134). CSPs are listed separately
   * wherever a breakdown is shown. false → branches only.
   */
  countCsps: true,
  /**
   * Spelling of the Dabi programme in labels the pipeline makes (the programme glossary).
   * Bangla Academy spelling; BRAC's CSV text keeps whatever spelling it uses.
   */
  dabiBn: 'দাবি',
  /** A figure written with a unit word ("৩.৫ লাখ") is approximate, so the UI shows "~". */
  unitFigureIsApprox: true,
  /** In "X থেকে A-B হয়ে" the A–B leg is a river crossing by this mode (Paturia–Daulatdia). */
  crossingLeg: 'ferry',
  /** The district's government portal until BRAC gives the URL: the national pattern. */
  govPortalUrl: (slug: string): string => `https://www.${slug}.gov.bd`,
} as const;
