The DESIGN-SPEC §4.0 glyph set as one `<Glyph name size>` component (`glyphs.ts` holds the
paths), plus `AlertMark` (the ink "!" square) and `Spinner` (square spinner, static "…" under
reduced motion and Lite). Created by F8a because the primitives need them; F8b/F8c import
from `ui/icons/index.ts` and add glyphs to `glyphs.ts` rather than inlining SVG.
