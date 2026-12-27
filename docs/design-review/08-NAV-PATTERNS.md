# 08 Navigation patterns: what we take from Mir's ten

27 Dec 2026. Decision and build spec. No app code was changed.

**Result:** one floating bar with five labelled places, search among them under the thumb. It gets shorter while you read and grows back when you scroll up. Personal things move to the top right. In a district you can also swipe between the five groups. Nothing is reachable by a gesture alone.

**Take:** floating pill, search by your thumb. **Take in part:** animated icons, shrinks as you scroll, collapsing title, swipe to switch tabs. **Drop:** long press shortcuts, bar becomes a menu, slide over side menu, swipe back anywhere (the phone's own back stays).

**How it was tested.** The proposed bar, the scroll rule and the swipe were laid over the running demo in Chrome, with simulated touches. Files in `docs/screens-2026-12-27/patterns/`: `pill-test.png` (nine screens at 390, 360 and 320, both themes), `logic-test.png`, and the scripts. The mock keeps the old header; section B3 replaces it.
**Not checked:** a real phone or real fingers, Chrome 84 to 87, iPhone, screen reader, the on-screen keyboard. I did not find the post or video the ten names come from; the meanings below are matched to platform guides.

## A. Decisions

| # | Pattern | What it is | Decision | Reason | Sources |
|---|---|---|---|---|---|
| 1 | Floating pill | The tab bar is a rounded plate above the page, not a strip on the edge | **TAKE** | It frees no space (it takes 76px, the strip 64), but the map and page run on behind it, and it is what makes #4 work. Solid colour, no glass | S1 S3 S4 S5 |
| 2 | Search by your thumb | Search sits in or beside the bottom bar | **TAKE**, as fifth item with a label | A directory's main task was in the top right corner. A separate round button squeezes the tabs; Apple's App Store and Games went back to search inside the bar in iOS 26.4 | S2 S3 S6 S7 |
| 3 | Animated icons | Icons move when chosen | **IN PART** | One moving mark shows where you went. No wiggles, loops or Lottie files | S3 |
| 4 | Shrinks as you scroll | The bar gets smaller on the way down and returns on the way up | **IN PART** | 60 to 44px, but all five icons stay. In iOS 26 it folds into one icon, which costs an extra tap | S1 S8 S9 S11 |
| 5 | Collapsing title | Big title in the page becomes a small one in the header | **IN PART** (already built) | The name appears in the header once the H1 has left. The header itself stays, because it holds the back arrow | S9 |
| 6 | Swipe to switch tabs | A sideways flick opens the next tab | **IN PART**: only the five groups in a district | They are equal parts of one page. Not between the five places: the map pans, rails slide, and Material advises against it | S10 S11 S12 |
| 7 | Long press shortcuts | Hold a tab for a small menu | **DROP** | Hidden, and on a link Chrome opens its own menu. Everything it would hold is one or two taps away. If the app is installed later, use shortcuts on its home screen icon | S13 S16 |
| 8 | Bar becomes a menu | The bar opens into a panel with more choices | **DROP** | With five places there is no "more". We already have the good version: in the 60-second game the bar turns into the clock | S1 S5 |
| 9 | Slide over side menu | A drawer from the edge | **DROP** | Hidden menus were used in 57% of cases on phones, partly visible ones in 86%. The drawer's edge swipe is also Android's back swipe | S14 S15 |
| 10 | Swipe back anywhere | Swipe right anywhere to go back | **DROP** our own version | It is a system gesture in iOS 26. Android has back on both edges or as a button. Ours would fight the map, the rails and #6. We protect the system's back instead (B7) | S4 S15 S17 |

**The three questions**
- **Does the district suit swiping?** Yes, with limits. Only one group is loaded at a time and heights differ a lot, so content does not follow the finger: a clear flick switches, as if the tab had been tapped. Photo rails, map plates and fields are left out. In the test it switched both ways and ignored a rail, the screen edge, a vertical scroll and a diagonal drag. Build it last; it is the first thing to cut.
- **Should search move to the thumb?** Yes. About half of the people seen touching a phone held it in one hand (49% of 780, 2013). The same author later withdrew his reach drawings and says people mostly touch the middle of the screen. So the wide field on home, mid-screen, stays, and the bar item serves every other page.
- **Is there too much in the bar?** The number is right (3 to 5), one member is wrong. `আমার দেখা` is personal and, I assume, opened less often; it moves to the top right, with the count as a reason to tap. `পথ` stays: journeys are a main task and part of the demo. A real ambiguity to fix: `খেলা` is always drawn in the strong label colour, so on other pages two items look chosen.

## B. Build spec

### B1. The bar (phones and tablets, below 1024px)
Order: `হোম` `মানচিত্র` `খেলা` `পথ` `খুঁজুন`.

| | 320 (up to 340) | 360 | 390 | 600 to 1023 |
|---|---|---|---|---|
| Side margin | 8 | 12 | 12 | centred, 420 wide |
| Bar width / cell | 304 / 58 | 336 / 65 | 366 / 71 | 420 / 82 |

- Widest label measured: 34px, so every label fits. Every cell is at least 58 x 60 (58 x 44 when short).
- **Wrapper** `.dock`: `position: fixed`, left, right and bottom 0, height `calc(var(--bar) + env(safe-area-inset-bottom))`, z 3, `pointer-events: none`, carries `data-bar`. Set `--bar: 76px` (8 above, 60, 8 below). The `nav` inside is 60px high, bottom `calc(8px + env(...))`, padding 0 6px, `pointer-events: auto`, `user-select: none`.
- **Fade** behind it, 84px: `linear-gradient(to top, var(--raise) 30%, transparent)`, so cut-off lines of text don't show around the bar.
- **Two plates**, both `position: absolute`, at the bottom, full width, radius 22px, `background: var(--dock)`, `border: 1px solid var(--dock-line)`: `.small` 44px high, always there; `.big` 60px high on top of it. **Shrinking is only `.big` fading out**, so no size, clip or radius animates. The radii must be equal: with 30 and 22 a double corner showed in the first test.
- New tokens: dark `--dock:#33202f; --dock-line:#5a4354`; light `--dock:#fdfcfe; --dock-line:#c9bec7`. No blur, no shadow.
- **Item:** 34px icon box, 4px from the top; label 13/17, weight 500, `--soft`. Chosen: icon `--sel`, label `--text` 600. `.play` loses its own label colour. Pressed: icon 1px down, .12s.
- **Mark:** one 48 x 32 plate, radius 16, `--sel-bg`, behind the icons. Wrap it in a box one cell wide and move that by `translateX(calc(var(--i) * 100%))`, .26s `--out`.
- **Game:** ring 34px. When chosen, the mark fades out and the ring's disc turns `--sel-bg`. Dot and arcs as now.
- **Other pages:** `/me`, contribute, sign-in and not found have no item in the bar: mark at opacity 0, no `aria-current`.
- This overrules "no pills" in 05-MERGE-SPEC, for this bar and its mark only. It is the one thing that floats over everything, so its shape should differ from cards and buttons. Everything else keeps 10 and 18px.

### B2. Short and tall
A new hook, `src/lib/shell/use-dock.ts`, sets a class on the dock through a ref. No React state, no attribute on `html`.
- One passive `scroll` listener on `window`, work inside one `requestAnimationFrame`, reading only `scrollY` (never below 0, for iPhone bounce). Add up movement in one direction; a change of direction starts again at 0.
- **Short** after 48px down, once `scrollY > 120`. **Tall** after 24px up, when `scrollY < 80`, on any page change, or when focus enters the bar.
- **End of page:** an IntersectionObserver on a 96px marker at the end of `main` makes it tall. Do not read `scrollHeight` while scrolling.
- After a page change, a group switch or a restored scroll, ignore scrolling for 400ms and only store the position.
- Always tall when `data-stage="full"` (map, route, games).
- Short: `.big` opacity 0 (.2s), labels opacity 0 (.12s), icon boxes, mark and ring `translateY(17px)` (.2s `--out`). Tapping works at once in both states. Measured: 60 frames a second with a 4 times slower processor on this computer, home page.
- The browser's own toolbar hides at the same time. That moves the dock, not the page: `--vh` is set at load and stays fixed.

### B3. Header (56px)
- **Five main screens and `/me`:** logo, page name (not on home), then one button: foot icon 20px and `{seen}/৬৪` in 14px 600, min 44 x 44, link to `/me`, `aria-label="আমার দেখা, {n}টি জেলা"`. Not shown on `/me`. When a stamp is added, the number scales 1.15 to 1 in .24s.
- **All other pages:** back arrow and title only. That clears two buttons from the district photo.
- **Search** leaves the header on phones. **Theme** moves to the end of `/me` as a `Switch`: `দিনের রঙে দেখুন`. On a computer both stay where they are.
- **Title:** keep `Title.tsx` as it is. Remove the .2s background fade from `.header`: in the "before" sheet the four action buttons show through it. Make the background change at once and let only the title fade.

### B4. Search
- From the bar, `/find` opens with recent, nearby and types in view and **no keyboard** (Apple's "standard tab"). Tapping `খুঁজুন` again focuses the field. From the field on home, it opens with the cursor in the field: pass `state: { focus: true }`.
- The field stays at the top of the page. A field at the bottom depends on the keyboard, and Chrome changed how that works in version 108 (S18).
- **Keyboard open:** hide the dock (`visibility: hidden`) while `visualViewport.height < --vh * 100 - 150`; listen to `visualViewport` `resize`. Before Chrome 108 the bar would otherwise sit on top of the keyboard. Applies on every page with a field.

### B5. Swipe between groups (district, phones only)
New hook `src/lib/use-swipe.ts`, on `section.group` only. Passive `touchstart`, `touchend`, `touchcancel`; no `preventDefault`, no `touch-action` change.
- **Ignore the start if:** more than one finger; within 32px of either screen edge (Chrome's own back zone is 24, S17); inside something that scrolls sideways, a `canvas`, `input` or `textarea`; or text is selected.
- **Switch if:** at least 56px sideways, at least twice as far sideways as up or down, within 600ms. Left opens the next group, right the one before. At the first and last nothing happens; it never leaves the page.
- Call the existing `open(id)`, so the address, `replaceState` and the jump to the group bar are the same as for a tap. The new group enters from the side it came from: `translateX(±12px)` and opacity, .24s `--out`. Rails reach the screen edge, so check that this adds no sideways scroll; if it does, use opacity only.
- The tabs and the `এরপর` row stay, so there is always a visible way.

### B6. Special screens
- **Map, route, today's game, how far:** bar always tall. `usePeek` measures `[data-bar]`, so the panel rises by 12px by itself. Panel content must end above the bar.
- **60-second game:** `bar: false` removes the dock and its fade. The clock stays a full-width strip on the edge, 64px: the different shape says the menu is gone. In `Short.module.css` replace `var(--bar)` with 64px, because `DashPage` counts on 64. It enters with `translateY(100%)` to 0, .2s. `খেলা থামান` stays the visible way out.
- **Toast** (z 4): 4px above the dock instead of 12. The sign-in notice (z 5) stays above both.
- **From 1024px:** no floating bar. One line as now: logo, five places with `আমার দেখা`, search field, theme. Render six items and hide one per width with `display: none`: `me` below 1024, `find` from 1024. No short state, no swipe.

### B7. Back
- Back arrow top left on every inner page, 44px, never hidden. Android's own back works with the thumb.
- Add `overscroll-behavior-x: contain` to every rail (`Choice`, `District` x2, `Find`, `Home`, `Me`, `Route` x2), so the end of a rail does not turn into "back". **Don't** set it on `html` or `body`: that would switch off the browser's back swipe.
- Filters, chips and groups keep using `replace`, so one back always leaves the page.

### B8. Access, reduced motion, slow phones, Chrome 84
- `nav aria-label="মূল পাতা"` with real links and `aria-current="page"`. Labels fade by opacity, so screen readers keep them. Plates, mark and fade are `aria-hidden`. Focus makes the bar tall; the ring is 2px `--focus`, offset -4px, so the plate does not cut it.
- `scroll-padding-bottom: 92px` on `html`, so a focused field or link is not hidden behind the bar.
- **Reduced motion:** the rule in `atlas.css` already makes changes instant. The bar still gets short. **`html.lite`:** `atlas.css` has no rule for it yet; add `transition: none; animation: none` for the dock, header and group.
- **Chrome 84:** no `inset`, `dvh`, `:has`, `:is`, `aspect-ratio`, `overflow: clip`. Never call `matches(':focus-visible')`: it throws before 86. `gap` in flex, `visualViewport` and IntersectionObserver are fine.

### B9. Files
| File | Change |
|---|---|
| `src/app/shell/AtlasShell.tsx`, `.module.css` | Dock, six items, header, no search or theme on phones |
| `src/lib/shell/handle.ts`, `src/features/find/routes.ts` | Add tab `find` |
| `src/lib/shell/use-dock.ts`, `src/lib/use-swipe.ts` | New, each with a small test |
| `src/styles/tokens-atlas.css`, `atlas.css` | `--bar`, `--dock`, `--dock-line`, `lite`, scroll padding |
| `src/ui/kit/GameRing.tsx`, `.module.css` | Size 34, chosen state |
| `src/features/me/MePage.tsx` | Theme switch at the end |
| `src/features/find/FindPage.tsx`, the home page | Focus only when asked |
| `src/features/district/DistrictPage.tsx`, `.module.css` | Swipe, direction of entry |
| `src/features/play/Short.module.css`, `src/ui/kit/Toast.module.css` | Clock 64px, toast gap |
| `tests/tools/flows.py` line 114 | `আমার দেখা` is now in the header on phones |

Order: bar and header, then short and tall, then search and keyboard, then swipe.

## C. Risks and how to test them

| Risk | Test |
|---|---|
| The bar covers the last row or a main button | 320x568, 360x560, 360x640, 390x844: scroll each page to the end. On home at 320x568 the main button ended about 7px above the bar in the mock, so nothing may be added above it |
| It flickers with small finger moves or when the browser toolbar hides | Real Android phone: slow scroll, stop, 10px back and forth, fling to the end |
| Short icons without labels confuse people | Ask two people to open `পথ` halfway down a district. If they hesitate, remove the short state (one class) |
| A swipe switches groups by mistake | Real phone: scroll all five groups with the thumb, slide every rail to its end, select text, swipe from both edges with gesture navigation on |
| `আমার দেখা` is found less | Ask for "the districts you have visited" from home. If it fails, swap it with `পথ`, which also opens from map and district |
| The bar sits on the keyboard or stays hidden after it closes | Chrome 87 and a current one: search, note in `আপনার অংশ`, corrections. Close the keyboard with the system back button |
| Frames drop on slow phones | One recording on a phone with 2GB of memory: home from top to end and back, over 30 frames a second |
| The jump to `/find` while the page is still loading | Slow 3G: the item is marked only when the page arrives; the thin line at the top must show |

**For Mir's eye:** the bar growing and shrinking on home, the mark sliding between places, day theme on the map, a swipe through Rajbari.

## D. Sources
Opened means the page was fetched and read through a tool that returned its text or a summary. All on 27 Dec 2026.

| | Source | Used for | Status |
|---|---|---|---|
| S1 | developer.apple.com/design/human-interface-guidelines/tab-bars.md | Floats above content; keep it visible; avoid overflow; labels; may minimise with an accessory | Opened, full text |
| S2 | developer.apple.com/design/human-interface-guidelines/search-fields.md | Two styles of search tab; "place search at the bottom if there's room" | Opened, full text |
| S3 | nngroup.com/articles/liquid-glass | Crowded tabs beside a separate search button, controls that come and go, motion without use | Opened |
| S4 | developer.apple.com/videos/play/wwdc2025/284 | Minimise on scroll, search tab, back swipe from content | Opened, transcript |
| S5 | 9to5google.com/2025/05/18/material-3-expressive-toolbars | Floating toolbar is for page actions, not beside a navigation bar; Material 3 had no floating navigation bar (May 2025) | Opened. The m3.material.io pages were not |
| S6 | 9to5mac.com/2026/02/23/ios-26-4-makes-two-app-updates-that-bring-back-ios-18-designs | App Store and Games put search back in the bar (betas) | Opened |
| S7 | uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php | 49% one hand, of 780; the author's later correction | Opened |
| S8 | 9to5mac.com/2026/05/13/ios-27s-new-design-leak-sounds-a-lot-like-what-ive-been-wanting-most | Which Apple apps fold the bar and which don't. One writer's opinion; I found nothing on what iOS 27 finally shipped | Opened |
| S9 | nngroup.com/articles/sticky-headers | Small, solid, returns after a small scroll up | Opened |
| S10 | m1.material.io/components/tabs.html | Swipe between tabs; not with maps or swipeable rows. Older edition | Opened |
| S11 | m1.material.io/components/bottom-navigation.html | 3 to 5 places, no swiping between them, may hide on scroll. Older edition | Opened |
| S12 | material.io/components/bottom-navigation | Sideways motion misleads people into swiping | Search result only |
| S13 | nngroup.com/articles/3d-touch; Aalborg thesis on touch gestures; Mozilla bug reports on `contextmenu` | Long press is hidden and hard to tell apart; Chrome's own menu | Search results only |
| S14 | nngroup.com/articles/hamburger-menus | 57% and 86%; 15% slower on phones | Opened |
| S15 | developer.android.com/training/gestures/gesturenav, .../design/ui/mobile/guides/patterns/predictive-back | Back from both edges; conflict with drawers and carousels | Opened |
| S16 | web.dev/articles/app-shortcuts | Shortcuts on an installed app's icon; three on Android | Opened |
| S17 | chromium.googlesource.com, ui/android/overscroll_refresh.h; overscroll_controller_android.cc | Back swipe starts within 24dp of the edge; respects `overscroll-behavior-x` | Header opened; the second only in results |
| S18 | developer.chrome.com/blog/viewport-resize-behavior | Keyboard no longer resizes the page from Chrome 108 | Opened |

My own judgement, not from a source: the thresholds in B2 and B5, moving `আমার দেখা`, and how often staff will use each place. No usage data exists yet.
