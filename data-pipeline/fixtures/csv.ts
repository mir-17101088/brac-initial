// BRAC's demo CSV ("VISUAL DISTRICT DIRECTORY front design demo.csv"): a title row, a header
// row (Content type, Content to populate, Demo text), then one row per section, numbered
// "1." to "15." in the first cell. Only the third cell (the demo text) is content.

/** RFC 4180 parse: quoted cells may hold commas, newlines and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (quoted) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (quoted) throw new Error('CSV ends inside a quoted cell');
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export interface CsvSection {
  /** 1–15, from the "N." prefix of the first cell. */
  n: number;
  title: string;
  ask: string;
  /** The demo text, exactly as in the file (newlines normalised to \n). */
  text: string;
  /**
   * Non-empty lines of the demo text, trimmed (the CSV pads some with spaces) and in NFC, for
   * parsing. Output strings are mapped back to `text` (see Source.take in content.ts).
   */
  lines: string[];
}

export function csvSections(text: string): Map<number, CsvSection> {
  const out = new Map<number, CsvSection>();
  for (const cells of parseCsv(text.replace(/\r\n?/g, '\n'))) {
    const m = /^(\d+)\.\s*(.*)$/s.exec(cells[0] ?? '');
    if (!m) continue;
    const n = Number(m[1]);
    const demo = cells[2] ?? '';
    out.set(n, {
      n,
      title: (m[2] ?? '').trim(),
      ask: (cells[1] ?? '').trim(),
      text: demo,
      lines: demo
        .split('\n')
        .map((l) => l.trim().normalize('NFC'))
        .filter((l) => l !== ''),
    });
  }
  for (let n = 1; n <= 15; n++) if (!out.has(n)) throw new Error(`CSV has no section ${n}.`);
  return out;
}
