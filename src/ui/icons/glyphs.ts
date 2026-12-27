// The §4.0 glyph set (DESIGN-SPEC §4.0, §2.6): 24×24 grid, stroke 1.75, square caps, miter
// joins, currentColor. Circles are written as two arcs so every glyph is one path.
export const GLYPHS = {
  back: 'M15 5l-7 7 7 7',
  'chev-r': 'M9 5l7 7-7 7',
  'chev-d': 'M5 9l7 7 7-7',
  'arrow-r': 'M4 12h15M13 6l6 6-6 6',
  'arrow-d': 'M12 4v15M6 13l6 6 6-6',
  ext: 'M7 17L17 7M9 7h8v8',
  search: 'M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.5 15.5L20 20',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  share: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v7h14v-7',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  flag: 'M6 21V4h11l-2 4 2 4H6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  locate: 'M12 3v4M12 17v4M3 12h4M17 12h4M8 8h8v8H8z',
  'locate-off': 'M12 3v4M12 17v4M3 12h4M17 12h4M8 8h8v8H8zM4 20L20 4',
  layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  phone: 'M5 4h4l2 5-3 2c1 2 3 4 5 5l2-3 5 2v4h-3C10 19 5 14 5 7z',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5',
  lock: 'M6 11h12v10H6zM9 11V7h6v4',
  check: 'M5 12l5 5 9-10',
  clock: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8v4l3 2',
  return: 'M9 14l-5-5 5-5M4 9h11a5 5 0 0 1 0 10h-3',
  offline: 'M3 3l18 18M8.5 12.5A6 6 0 0 1 12 11M5 9a11 11 0 0 1 4-2M14 7a11 11 0 0 1 5 2M12 18h.01',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  pin: 'M12 21l-6-8V4h12v9zM10 7h4v4h-4z',
  theme: 'M12 4a8 8 0 1 0 0 16zM12 4a8 8 0 0 1 0 16',
  /** The loading spinner's 3/4 square (§4.9); Spinner rotates it. */
  spin: 'M4 9V4h16v16H9',
  /** Filled, not stroked (VideoFacade). */
  play: 'M9 7l8 5-8 5z',
} as const;

export type GlyphName = keyof typeof GLYPHS;
