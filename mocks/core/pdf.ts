// A one-page placeholder PDF for documents BRAC has not sent yet (the fixtures point every
// report at /mock-media/docs/<id>.pdf). Built here so no binary sits in the repo. ASCII only:
// the standard Helvetica font has no Bangla.

const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '?');

/** A valid single-page PDF (A4) that says it is a placeholder for `documentId`. */
export function placeholderPdf(documentId: string): Uint8Array<ArrayBuffer> {
  const lines = [
    'Placeholder PDF from the mock server.',
    'BRAC has not sent this report yet.',
    `Document: ${documentId}`,
  ];
  const text = lines
    .map((l, i) => `BT /F1 14 Tf 72 ${770 - i * 22} Td (${esc(l)}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Everything above is ASCII, so string length = byte length.
  return new TextEncoder().encode(out);
}
