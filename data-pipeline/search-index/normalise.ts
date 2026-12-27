// The search normaliser. The index stores every name already passed through `searchKey`;
// the client (B5, src/features/search) must apply the same function to the query. The test
// vectors in normalise.test.ts are the spec: port them with the function.
//
// Rules, in order:
// 1. NFC, lower case; Bangla digits → Latin (৪৬৩ = 463).
// 2. Latin: accents dropped, apostrophes dropped ("Cox's" → "coxs").
// 3. Bangla folds for common typing variants: ী → ি, ূ → ু, chandrabindu dropped,
//    ড়/ঢ় → র (after NFC they are ড/ঢ + nukta), other nukta dropped (য় → য), ঙ্গ → ংগ,
//    ৎ → ত, ZWJ/ZWNJ dropped.
// 4. Everything that is not a letter or digit (spaces, hyphens, slashes, dots) is dropped.

export function searchKey(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
    .replace(/['’`]/g, '')
    .replace(/[‌‍]/g, '')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/ঁ/g, '')
    .replace(/[ডঢ]়/g, 'র')
    .replace(/়/g, '')
    .replace(/ঙ্গ/g, 'ংগ')
    .replace(/ৎ/g, 'ত')
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}
