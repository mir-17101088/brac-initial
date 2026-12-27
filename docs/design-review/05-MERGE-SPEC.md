# 05 Merge spec: one app from A (Night Atlas) and B (Aaj Kothay)

24 Dec 2026, for the engineers building tonight, in a new folder; `design-options-v3/` stays untouched. The design calls here are made; Mir reviews them in the morning.
**Read as:** a field app for BRAC staff on old phones, night-atlas look, playful but quiet. Dials: variance 6, motion 6, density 5.
**Checked:** 17 views of A and B (15 at 390px wide, 2 at 1280); tap sizes and page lengths measured in Chrome; map geometry computed from `shared/data.js`; first screens of the merged home and district mocked with the real font, map and photo at 390, 360 and 320 in both themes. **Not checked:** a real phone, Chrome 84, a screen reader, sunlight, and the route, game and hub screens, which exist only as this text.
`Backticks` hold exact UI strings. `{n}`, `{name}`, `{km}` are values from data, shown in Bangla digits. Never type a figure that data does not give.

## A. Review, worst first

| # | Screen | Problem | Evidence | Fix |
|---|---|---|---|---|
| 1 | Game, A and B | Hidden. It has no tab, and while you play the bar says হোম | A: one row at y=574 with a map icon and no clue. B: y=631 of 844, under the photo card. Weekly list is linked only from the game's end and আমার দেখা | Middle tab, first clue on the first screen of home, a hub (D1, D3) |
| 2 | Country map taps, both | A tap opens a page at once, often the wrong one | At phone width 36 of 64 districts are under 44px on the short side, the smallest 24px. Jhalokathi and Pirojpur centres are 16px apart | A tap selects and zooms; the panel confirms (D2) |
| 3 | Routes, both | Not routes. 62 districts have none | A draws a decorative arc from Dhaka over the Padma, with no distance or time. B has text only | Real route screen for all 64 (D8) |
| 4 | Reading in A | You read through a slot, with a scroll inside a scroll | 394 of 844px shows text; "যাওয়ার আগে" is 2,049px long | Normal page scroll (D0) |
| 5 | Rajbari in B | Too long, one white box repeated | 7,063px, 19 boxes, three maps of the same district | One group at a time, each with its own layout (D9) |
| 6 | Office list, both | Unusable in big districts | Dhaka: 489 rows, 28,872px, 507 controls. 23 districts have over 60 rows | Group by upazila, 20 at a time, filter inside (D11) |
| 7 | Section bar, both | Two groups are off screen. In A, Back steps back through tabs | 3 of 5 labels fit at 390; each tab adds a history entry (read in the code) | Short labels, all five visible at 320 (D9); tabs use `replaceState` |
| 8 | Game start in A | The hint says nothing and labels cover the board | All 64 are lit while the text says "the lit area"; 18 names on a 205px-wide country; 189px empty below | No names on the board, hint changes per clue (D4) |
| 9 | Dhaka page, both | Same dots shown twice in B; lights land on the text | 39 lights fall outside their simplified outline, 11 of them Dhaka's | Clip lights to the outline; one map per page (D10) |
| 10 | Map filter in A | Everything looks selected | 13 of 13 types start with an amber border; seeing only Aarong takes 12 taps | One choice at a time, `সব` first (D2) |
| 11 | The 62 bare districts | Nothing to do or learn there | Counts, neighbours, a list of what is missing | True facts computed from data, route, stamp (D10) |
| 12 | আমার দেখা, both | Adding past visits means opening each district | B's album is 64 equal cells, 3,167px; A hides what is left to collect | Album by division with an add mode (D13) |
| 13 | Search, both | An almost empty screen | Two suggestions; in A a cut-off strip of map behind | Recent, nearby and types before typing (D12) |
| 14 | District header, both | Name printed twice | Header and H1, about 400px apart | Header name appears only after H1 leaves (D0) |
| 15 | Colour in B | Too many roles | Teal, magenta, orange and amber; two magenta buttons on one page | A's two-colour rule (C) |

**Keep from A:** one living map across screens, photo inside the outline, magenta = BRAC, amber = yours, tight type, wrong answers explained kindly. **Keep from B:** page scroll, clue printed on home, typed answers, types as rows with counts, quick actions under the name.
**Content faults to fix while building:** (1) "অংশগ্রহণকারী নারী ৮২%" is our reading; BRAC's file says only `নারী ৮২%` and `পুরুষ ১৮%`, so print that. (2) The plan says 398 approximate and 28 unknown positions, but `data.js` has 421 and 15. Compute, never hard-code.

## B. The merged concept

1. One live map of Bangladesh sits at the top of every page. The page scrolls normally and slides over it.
2. Five places in a fixed bar, the game in the middle with a five-part ring that fills as clues open.
3. Today's clue can be read on home without a tap, and the home map turns into the game board.
4. A district opens as its photo inside its own outline; dusk falls, its BRAC lights come on, then you read one group at a time.
5. A route is a small journey: the real line draws, a vehicle runs it, districts light as it enters, BRAC centres by the road sparkle and are counted.

**Changed from the skeleton, and why**
- **District: one group at a time**, not one long scroll. It cuts 7,063px to at most about 2.5 screens at a time (A's longest group is 2,049px), gives each group a link, and loads fewer photos on old phones. Each group ends with the next group's name, so reading on is still one tap.
- **Home map is off-centre**, country right, question left. A centred country wastes half the width. With the question beside it, the clue and its button fit above the bar even at 360x560 (measured).
- **A tap on a map never opens a page.** It selects. Same rule on home, map, game and picker.
- **60-second game accepts a near tap** (22px from the outline) and stops the clock while it shows the right place. An exact tap is not fair at 24px.
- **"কত দূর?" is played with a ring that grows on the map** as you slide, so people learn why roads are longer than straight lines.
- **"কাছে কী আছে" is a mode of the map screen**, not a separate feature. Stamps are grouped by division, and visits can be added in bulk.
- **Theme starts dark**, then remembers the choice. Old Androids report "light" even when nobody chose it, so the system value tells us little, and night is the look Mir picked. This departs from his 21 Oct note (follow the system). One constant flips it: `DEFAULT_THEME='dark'|'light'|'system'`. `?theme=light` forces a theme for demos.
- **Added:** yesterday's answer, "what the week looked like" on the weekly list, a spoiler-free result to send to a colleague.

## C. Tokens

```css
:root,[data-theme="dark"]{color-scheme:dark;
 --ground:#0D070D;--raise:#1F131F;--inset:#150C15;--tint:#33202F;--sel-bg:#3D2437;--line:#3A2738;--edge:#8F7289;
 --text:#FBF1F6;--body:#DCCBD6;--soft:#B9A4B1;--act:#D2007C;--on-act:#FFFFFF;--sel:#FFC35C;--on-sel:#1F131F;--err:#FFA3A3;--focus:#FBF1F6;--logo:#FBF1F6;
 --m-sea:#0D070D;--m-land:#1B111B;--m-off:#130B13;--m-dist:#4A3547;--m-div:#7A5F74;--m-river:#34507A;--m-river-on:#6C97CF;--m-net:#94798C;--m-rail:#A892A4;--m-label:#F1E4EC;--m-lit:#FF4FB0;--m-mine:#6A4A22;--shade:0 -8px 24px rgba(0,0,0,.4)}
[data-theme="light"]{color-scheme:light;
 --ground:#E9ECF1;--raise:#FDFCFE;--inset:#F1EFF4;--tint:#F6E7F0;--sel-bg:#FFEFD2;--line:#DDD6DC;--edge:#857080;
 --text:#2A1427;--body:#46303F;--soft:#69525F;--act:#C80074;--on-act:#FFFFFF;--sel:#9A5200;--on-sel:#FFFFFF;--err:#B3182B;--focus:#2A1427;--logo:#EC008C;
 --m-sea:#DCE3EC;--m-land:#F8F6FA;--m-off:#E9EAF0;--m-dist:#C9BEC7;--m-div:#8F7C8A;--m-river:#8FB4D8;--m-river-on:#3A72A8;--m-net:#8A7584;--m-rail:#5E4B59;--m-label:#2A1427;--m-lit:#C80074;--m-mine:#F6C878;--shade:0 -8px 24px rgba(42,20,39,.12)}
:root{--r:10px;--r-panel:18px;--bar:64px;--head:56px;--side:16px;
 --t-press:.12s;--t-fade:.2s;--t-panel:.32s;--out:cubic-bezier(.2,.8,.2,1);--glide:cubic-bezier(.6,0,.2,1)}
```

Contrast, computed (lowest value over ground, raise, inset, tint and sel-bg):

| Pair | Dark | Light | Need |
|---|---|---|---|
| text / body | 12.6 / 9.0 | 14.3 / 10.0 | 7 |
| soft (14px and up) | 6.0 | 5.9 | 4.5 |
| amber `--sel` as text / error text | 8.8 / 7.3 | 4.9 / 5.7 | 4.5 |
| white on `--act` / text on filled `--sel` | 5.2 / 11.3 | 5.7 / 5.9 | 4.5 |
| button `--act` / control border `--edge` against surface | 3.4 / 4.2 | 4.8 / 3.8 | 3 |
| map label on land / on sea / on visited fill | 14.9 / 16.2 / 6.5 | 15.9 / 13.2 / 11.0 | 4.5 |
| selected outline / BRAC light on land | 11.6 / 6.1 | 5.5 / 5.3 | 3 |
| active roads / rail / rivers on land | 4.7 / 6.4 / 6.1 | 3.9 / 7.4 / 4.7 | 3 |

- **Colour has two meanings only.** Magenta = a BRAC light, or the one main button. Amber = yours or selected. Photos, muted roads and rivers are the only other colour. Text links are `--text`, weight 600, with a 1px `--edge` underline, never magenta. On the map, `--m-off` is land outside the lit area and `--m-mine` a visited district. #EC008C is 4.25:1 on white: use it for the light-theme logo only.
- **Radius:** 10px on everything you tap, photos and map plates; 18px on panel tops (all corners when a panel floats on desktop). Circles only for the ring, stamps and vehicle. No pills.
- **Type, 8 sizes** (Anek Bangla, fallback Noto Sans Bengali, sans-serif; `px/line, weight, width`): H1 `30/37, 600, 84%` (44/54 from 1024px); H2 and key values `24/32, 600, 84%`; H3 `20/27, 600, 84%`; clues `20/28`, weight 400 under a heading (home, hub) and 600 alone (game); buttons, row and header titles `17/24, 600, 90%`; body `16/25, 400, 94%`; facts, chips, notes `14/20, 400 or 600, 94%`; bar and map labels `13/17, 500, 84%`. Wrapped headings use line height 1.35, because Bangla signs collide below that. Reading width at most 600px.
- **Space:** 4, 8, 12, 16, 24, 32, 48. Page side 16 (12 at 340px and below). 32 between sections, 12 inside them. No boxes round sections: space and one hairline do the work.
- **Layers:** stage 0, page 1, section bar 2, header and bottom bar 3, toast and offline strip 4, picker 5. No other z-index.
- **Old Chrome:** no aspect-ratio, `:has`, `:is`, `:where`, nesting, dvh, `inset`, container queries, color-mix, accent-color. `:focus-visible` came in Chrome 86, so write `:focus{outline:2px solid var(--focus);outline-offset:2px}` and then `:focus:not(:focus-visible){outline:0}`. No backdrop blur. In JS avoid `.at()`, `replaceAll`, `??=`, `structuredClone`, `Object.hasOwn`.

## D. Screens

```
 HOME                 MAP, picked          GAME, clue 2         ROUTE, arrived       DISTRICT
+------------------+ +------------------+ +------------------+ +------------------+ +------------------+
|brac           (o)| |brac  map    Q (o)| |<  today     Q (o)| |brac  route  Q (o)| |<            Q (o)|
|          /\__    | |     /\__      [+]| |                  | |  o to            | |   photo inside   |
|H1 line 1 \   \   | |    (    \_    [-]| |  32 of 64 lit    | |   \   roads,     | |   the outline,   |
|H1 line 2  ) lit) | |     \ lit )   [@]| |    [picked]      | |    ==*==\ rivers | |   dusk, lights   |
|2 small lines \   | |      \_ __\      | |     amber        | |          o from  | |          (stamp) |
|=====panel========| |=====panel========| |=====panel========| |=====panel========| |=====panel========|
|[Q search field  ]| |outline  name   x | |2nd clue   points | |from - to   [<>][r]| |H1 name           |
|H2 today?   (ring)| |        n centres | |clue text, 20px   | |road | rail | river| |one line          |
|first clue, 20px  | |[MAIN open page  ]| |earlier clue, 14px| |~km, ~time        | |facts, 14px       |
|[MAIN answer     ]| |route             | |[MAIN this one   ]| |- - page fold - - | |[of][rt][em][been]|
|my district ...   | |                  | |next     type name| |centres, districts| |5 labels, all seen|
|home map (O) rt me| |home map (O) rt me| |home map (O) rt me| |home map (O) rt me| |group text ...    |
+------------------+ +------------------+ +------------------+ +------------------+ +------------------+
```

### D0. Shell, used everywhere
- **Stage and page.** One fixed canvas, height `--stage`. `main` is normal flow, starts at `calc(var(--stage) - 18px)`, solid `--raise`, 18px top radius, 1px `--line` top edge plus `--shade`. Only the page scrolls (rails scroll sideways). JS sets `--vh` at load and on rotation, never on scroll. Heights: home `clamp(232px,43vh,400px)`; district 46vh, 240 to 420px; hub, week, me, offices, one office 38vh; map, the three games and route fill the screen down to the panel's visible part. Stage off on search and contribute.
- **Touch.** Reading pages: canvas `touch-action:pan-y`, taps only. Map, game, route: `touch-action:none`, pan, pinch and 44px zoom buttons. The panel always shows at least 164px, so the page can always be scrolled. The canvas stops drawing when covered or hidden.
- **Header, 56px, fixed.** Left: logo on the five main screens, back arrow elsewhere, then the title (17px). Right: search, theme, 44px each. No search icon on home. Clear over the stage with buttons on `--raise`; solid with a hairline once the page has moved 8px, or home's headline would slide under the logo (IntersectionObserver on a sentinel, no scroll listener). On district pages the title appears only after H1 has left. Theme button labels: `দিনের রঙে দেখুন` / `রাতের রঙে দেখুন`.
- **Bar, 64px plus safe area.** `হোম` `মানচিত্র` `খেলা` `পথ` `আমার দেখা`. Icon 24px, label 13px; the widest label is 51px, so it fits a 64px cell at 320. Current: icon `--sel`, label `--text` 600. **খেলা** is stronger by shape, not colour: a 36px ring of five arcs round a pin-with-question icon on a `--tint` disc. Arcs turn amber as today's clues open; solved = full ring with a tick; not yet played = an 8px `--act` dot, read aloud as `আজকের খেলা বাকি`. District, offices and office mark মানচিত্র; all games and the weekly list mark খেলা; contribute marks আমার দেখা.
- **Back** returns to the last screen with scroll, filter and typed text kept; opened directly, it goes one level up.
- **Loading.** Header, H1, field and an inline SVG outline of Bangladesh are in the HTML, so text shows at once. When the points file lands, the lights come on. After 6 seconds: `মানচিত্র আসতে দেরি হচ্ছে।` Failed: `মানচিত্র আসেনি।` with `আবার চেষ্টা করুন`; lists still work. No spinners.
- **Offline strip** under the header: `ইন্টারনেট নেই। খোলা পাতাগুলো দেখা যাবে।` **Toast:** above the bar, `--tint`, 48px, 3.2s, `role=status`. **Missing data:** `তথ্য আসছে` in `--soft`, inline, never an empty box. **Icons:** only `shared/icons.js` (24px, 1.7 stroke; it already has bus, train, ferry, route). Add sun, moon, swap, replay, locate and the game pin in the same style.
- **Photo credit:** `নমুনা ছবি: {by}, {licence}` under a single photo; one `ছবির সূত্র` disclosure per rail. **URLs:** `#/`, `#/map[/{type}|/{land}|/near]`, `#/play[/today|/dash|/far|/week]`, `#/route[/{from}/{to}/{mode}]`, `#/d/{slug}[/{group}|/offices]`, `#/o/{id}`, `#/find`, `#/me`, `#/contribute[/{slug}]`. Redirect old `#/game`, `#/board`.
- **600 to 1023px:** phone layout, page column 640px, stage full width. **1024px and up:** top bar 64px in one line (logo, five links with 20px icons and the ring, a 280px search field, theme). Left column 36%, 440 to 600px, scrolls with the page; the stage is sticky and fills the right. Map, game and route: stage fills the window, panel floats left, 400px wide, 24px in. The bottom bar is gone.

### D1. হোম
Stage: whole country at the right, 16px from the edge, from 40px below the top down to the panel (about 215px wide at 390); my district outlined in amber. Left, over the sea, bottom edge 28px above the panel: H1 `আজ কোথায় যাবেন?` broken after কোথায়, then 14px `৬৪ জেলা,` / `৪,০৫৭টি ব্র্যাক কেন্দ্র`. A tap on the country opens the map screen zoomed to that spot with the nearest district selected.
1. **Search field**, 52px, `জেলা, অফিস বা কোড`. Opens search.
2. **Today's game**, on the panel, no box. H2 `আজকের জেলা কোনটি?` with a 28px ring at the right; the clue at 20px; **main** `মানচিত্রে উত্তর দিন`; 14px `এখন পারলে ৫ পয়েন্ট`. Midway: current clue and `খেলায় ফিরুন`. Done: `আজকের জেলা ছিল {name}। পেয়েছেন {p} পয়েন্ট।` and link `এই সপ্তাহের তালিকা`; the magenta button then moves to item 4.
3. **My district.** Photo in its outline, 132x120, bleeding 8px past the margin; H2 `আমার জেলা {name}`; `৩৮টি কেন্দ্র, ৫টি উপজেলা`; three 44px links `অফিস` `পথ` `জরুরি`. No profile: `আপনার জেলা কোনটি?` and a picker.
4. **Shuffle**, a full-width `--inset` band. H2 `{n}টি জেলা এখনো দেখা হয়নি`, button `চলুন কোথাও যাই`, a 120px outline at the right. After the tap: outline or photo, name, one reason, `ঘুরে দেখুন`, `আরেকটা`. Only unseen districts. First true reason wins: a sourced quiz fact; `হাওরের জেলা।` / `উপকূলের জেলা।` / `পাহাড়ের জেলা।`; `{seen} জেলার পাশেই, অথচ এখনো যাননি।`; `এখানে আড়ং আছে।` (or BLC, AAF); `এখানে ব্র্যাকের {n}টি কেন্দ্র আছে।` All 64 seen: `সব জেলা দেখা শেষ!`
5. **ছবিতে জেলা**: rail of photo outlines, 150px tall, true widths, name below.
6. **মানচিত্রে কী দেখবেন?**: eight services as two columns of 44px rows with counts, then chips `হাওর` `উপকূল` `পাহাড়`. Each opens the map with only that lit.
7. **সব জেলা**: division chips, then names in three columns (two at 340px and below).
- Length at most 2,300px at 390 (B is 2,623). **1024+:** H1 on one line above the field; items 3 and 4 side by side; stage shows the country full height, hover names a district, click opens a small card beside it.

### D2. মানচিত্র
Stage: all centres lit; at country zoom only the eight division names; a district's name shows once it is 44px wide. Below scale 1.3 draw one light per 4px cell (3px when the country is under 160px wide), a little larger where there are more, no white overlap. Place it at the average of its offices' real positions, never at the cell's centre: my mock on a grid looked like newspaper halftone. This cures the white blob over Dhaka and cuts the drawing to about a third.
Panel, 164px: (1) three-way switch `কেন্দ্র` `ভূপ্রকৃতি` `কাছে কী আছে`; (2) one row of chips, one choice at a time, `সব` first; (3) one line of help.
- Help line: `কোনো জেলায় চাপ দিন।` Type chosen: `সারা দেশে {n}টি {type}`. Landscape: `{n}টি জেলা। সূত্র: {src}`. চর: `চরের জেলার তালিকা আসছে।` Area office: `এরিয়া অফিসের তথ্য আসছে।` Under সব: `{n}টি কেন্দ্রের অবস্থান জানা নেই, তাই মানচিত্রে নেই।`
- **Tap:** picks the district under the finger, or the nearest outline within 22px, and zooms until it is at least 120px wide. The panel becomes: outline 48px, name, `{n}টি কেন্দ্র, {division} বিভাগ`, close, **main** `জেলার পাতা খুলুন`, link `পথ`. Past scale 6 a light can be picked the same way: `কেন্দ্রের পাতা খুলুন`.
- **কাছে কী আছে:** chips `৫ কিমি` `১০ কিমি` `২৫ কিমি`; a ring on the map, lights outside it drop to 15%. Before a place is set: `মানচিত্রে চাপ দিন, অথবা "আমার অবস্থান" বেছে নিন।` Then `{r} কিমির মধ্যে {n}টি কেন্দ্র` and `সবচেয়ে কাছে {office}, সোজা পথে {km} কিমি`. None: `{r} কিমির মধ্যে কেন্দ্র নেই। পরিধি বাড়িয়ে দেখুন।` Location refused: `অবস্থান পাওয়া যায়নি। মানচিত্রে চাপ দিয়ে জায়গা বেছে নিন।` Ask for location only when that button is pressed.
- **1024+:** floating panel; all chips wrap; ring edge can be dragged.

### D3. খেলা (hub)
Stage: today's board in its current state (all lit, a smaller lit area, or the answer in amber).
1. H1 `আজকের জেলা`, 14px `পাঁচটি সূত্র, একটি জেলা। যত আগে ধরবেন, তত বেশি পয়েন্ট।`, the clue, **main** `মানচিত্রে উত্তর দিন`. When done: result line, main `{name} ঘুরে দেখুন`.
2. One line: `এই সপ্তাহে আপনি {r} নম্বরে` and `তালিকা দেখুন`. Not played: `আজকের জেলা খেললে তালিকায় আপনার নাম আসবে।`
3. Two rows, each with its own live 96px map picture at the right. `৬০ সেকেন্ডে কয়টা?`, `নাম দেখে মানচিত্রে জেলার জায়গায় চাপ দিন।`, `আপনার সেরা {n}টি` (a crop with one amber district). `কত দূর?`, `দুই জেলার রাস্তার দূরত্ব আন্দাজ করুন।`, `আপনার সেরা: গড়ে {km} কিমি এদিক-ওদিক` (two dots and a road). Never played: `এখনো খেলেননি`.
4. Link row `গতকালের জেলা ছিল {name}`. Note, 14px: `সাপ্তাহিক তালিকায় শুধু আজকের জেলার পয়েন্ট যোগ হয়।`
- **1024+:** same column; hovering a row previews that game on the stage.

### D4. আজকের জেলা (the only game that counts)
Lit area per clue: 64, 32, 16, 8, 4. No names at country zoom; from clue 3 the lit ones are named if they do not touch. A tap uses the D2 rule, among lit districts only.
Panel: `{n} নম্বর সূত্র` with five segments, right `এখন পারলে {p} পয়েন্ট`; clue at 20px; the last clue again in one 14px line (tap for all); then a 48px slot; then two 44px links `পরের সূত্র দেখুন` and `নাম লিখে উত্তর দিন`.
- **Slot before a pick** (text, not a dead button): clue 1 `যে জেলা মনে হচ্ছে, মানচিত্রে সেখানে চাপ দিন।`; later `আলো জ্বলা {n}টি জেলার একটি।` **After a pick, main:** `{name}, এটাই উত্তর`. A tap in the dark: `ওই এলাকায় নয়। আলো জ্বলা জেলায় চাপ দিন।`
- **Typing** opens a field in the panel, `জেলার নাম লিখুন`, with up to five names as 44px buttons. This keeps the game open to keyboards and screen readers.
- **Wrong:** `{name} নয়। নতুন সূত্র দেখুন।` **Clue 5:** `জেলাটির আকার এমন।` with a 96px outline; the skip link becomes `উত্তর দেখুন`.
- **Win:** H1 `ঠিক ধরেছেন, {name}!`, `{n} নম্বর সূত্রে, {p} পয়েন্ট যোগ হলো।`, the fact, main `{name} ঘুরে দেখুন`, links `এই সপ্তাহের তালিকা`, `সহকর্মীকে পাঠান` (phone share sheet: `আজকের জেলা, {date}: {n} নম্বর সূত্রে ধরেছি`, never the answer). **Missed:** `এবার হলো না। জেলাটি ছিল {name}।` `কাল নতুন জেলা আসবে।` Same main.
- Practice rounds stay, marked `অনুশীলন, পয়েন্ট যোগ হয় না`. In the real app the server checks answers.
- **1024+:** floating panel; the board fills the window; hover outlines, click picks.

### D5. ৬০ সেকেন্ডে কয়টা?
- **Idle:** country at rest. H1 as above, one line of rules, `আপনার সেরা {n}টি`, main `শুরু করুন`.
- **Playing:** the header becomes the question, `{name} কোথায়?` at 24px (longest name 183px), with `{n}টি হলো`. The bar becomes the clock: 64px, a shrinking `--text` line (`scaleX`), seconds left, `খেলা থামান`. This stops stray taps on the menu. Order: 28 big districts first, then 22 middle, then 14 small.
- **Right:** inside the outline or within 22px. It fills amber, next name slides in. **Wrong:** a small cross at the tap, the right district outlined and named, a thin line between them, `~{km} কিমি দূরে`, 1.1s with the clock stopped.
- **End:** H1 `{n}টি ঠিক`, `আপনার নতুন সেরা` if so, then `এগুলো মেলেনি, দেখে নিন` with names as chips to their pages. Main `আবার খেলুন`, link `খেলায় ফিরুন`. Leaving mid-round ends it without a score. No points, no stamps.

### D6. কত দূর?
Five rounds. Stage fits both towns, two amber dots with names.
- **Playing:** `{a} থেকে {b}, রাস্তায় কত কিলোমিটার?`; value at 24px; a native range input from 0 to the longest road in the data, 10 km steps, 44px thumb, with 44px minus and plus; main `এটাই আমার উত্তর`. A ring grows from the first town as you slide. Help, first round only: `গোল দাগ সোজা দূরত্ব দেখায়। রাস্তা ঘুরে যায়, তাই বেশি হয়।`
- **Answer:** the road draws while a counter climbs. `রাস্তায় ~{km} কিমি। আপনি {x} কিমি কম বলেছেন।` (or `বেশি বলেছেন`; within 10%: `একদম কাছাকাছি!`). Main `পরের পথ`, link `পুরো পথ দেখুন` to the route screen.
- **End:** `পাঁচ পথে গড়ে {km} কিমি এদিক-ওদিক`, best score, `আবার খেলুন`. If route data is missing, the hub row says `পথের তথ্য আসছে` and does not open.
- **1024+ (D5, D6):** the board fills the window; question and clock sit in the floating panel.

### D7. এই সপ্তাহের তালিকা
Stage: this week's past answers in amber with names; tap to select. My row first, on `--sel-bg`, then the gap line `আর {n} পয়েন্ট পেলে {r} নম্বরে উঠবেন।` (or `আপনি এখন সবার আগে।`), then the top ten in 48px rows: rank, name, points. Not a podium. 14px: `প্রতি রবিবার নতুন তালিকা শুরু হয়।` and, in the demo, `নামগুলো নমুনা।` Switch `তালিকায় আমার নাম দেখাবেন না`. Not played: main `আজকের জেলা খেলুন`. Nobody yet: `এই সপ্তাহে এখনো কেউ খেলেননি। প্রথম হোন।` Offline: `শেষ পাওয়া তালিকা দেখাচ্ছে।` **1024+:** list left, week map right.

### D8. পথ
Stage: our own map from OpenStreetMap data. The chosen network is strong (`--m-net`, `--m-rail` or `--m-river-on`), the others faint. Ferry legs dashed. The route is 4px `--sel` with a `--m-sea` casing. `মানচিত্রের তথ্য: © OpenStreetMap`, linked to openstreetmap.org/copyright, stays visible at 13px (the licence requires it). A district means its main town, not its middle.
- **Empty:** two 48px fields, `কোথা থেকে` (filled with my district) and `কোথায় যাবেন` (empty: 2px `--edge` border, `জেলা বা অফিস বেছে নিন`), swap button between them, switch `সড়ক` `রেল` `নদী`, then chips: `ঢাকা`, the nearest unseen district, the farthest unseen one. No main button; the second place starts the run.
- **Picking:** the search screen in pick mode, with `মানচিত্রে বেছে নিন` and `আমার অবস্থান` on top. **Working:** `পথ খুঁজছি` under a line that is already drawing.
- **Result, in view (168px):** `{from} থেকে {to}`, swap, replay (`আবার চালান`); the switch; `~{km} কিমি, ~{h} ঘণ্টা {m} মিনিট` at 24px, rounded to 10 minutes. **Below, by scrolling:** `গড়ে ঘণ্টায় {v} কিমি ধরে। যানজট ও ফেরির অপেক্ষা ধরা হয়নি।`; H3 `এই পথে {n}টি ব্র্যাক কেন্দ্র` with `রাস্তার ২ কিমির মধ্যে, আনুমানিক অবস্থান বাদে` (opens the list); `যে জেলাগুলো পড়বে`, outlines on one line in travel order, each a link; `পার হবেন: {rivers}`; main `গুগল ম্যাপে খুলুন`.
- **Rail:** `{station} থেকে {station}`, `ট্রেনের সময় রেলওয়ের সূচিতে দেখে নিন।` No station: `{name} জেলায় রেলস্টেশন নেই। সবচেয়ে কাছের স্টেশন {station}, ~{km} কিমি দূরে।` with a dashed road leg to it. Not connected: `রেলে এই দুই জায়গায় যাওয়ার টানা পথ নেই।`
- **River:** only along mapped ferry or launch lines, never along any river. `{ghat} থেকে {ghat}`, `দৈর্ঘ্য মানচিত্র থেকে মাপা। লঞ্চ চলে কি না, ঘাটে জেনে নিন।` None: `এই দুই জায়গার মধ্যে লঞ্চের পথ পাওয়া যায়নি।` Both no-route cases keep the two towns on the map and offer main `সড়কপথে দেখুন`.
- **Other:** same place `দুই জায়গা একই। অন্য একটি বেছে নিন।` Approximate office: `এই কেন্দ্রের অবস্থান আনুমানিক, তাই জেলা শহর পর্যন্ত পথ দেখানো হচ্ছে।` Data failed: `পথের মানচিত্র আসেনি।` `আবার চেষ্টা করুন`.
- **UI needs from the router:** km, minutes and the speed used, legs with mode, ordered district ids, centre ids within 2 km (exact positions only), river names crossed, stations or ghats.
- **1024+:** both fields, the switch and the whole result in the floating panel; hovering a district in the strip lights it on the map.

### D9. District with content (Rajbari, Tangail)
Stage: the photo in the district's outline on the live canvas; lights by type; my stamp, 44px, bottom right once visited. Caption 14px `প্রতিটি আলো একটি ব্র্যাক কেন্দ্র।` and the credit, at the end of group one.
1. H1 name; BRAC's own one-liner, whole, never cut; `৩৮টি কেন্দ্র, ৫টি উপজেলা, ঢাকা বিভাগ`; Tangail also `খসড়া, যাচাই বাকি` here and at the top of every group.
2. Four actions, 60px, icon and 14px label on `--inset`: `অফিস` `পথ` `জরুরি` `গিয়েছি` (then `দেখেছি`, amber, ticked). পথ opens D8 filled in.
3. **Section bar**, sticky at 56px: `পরিচিতি` `ব্র্যাক` `প্রেক্ষাপট` `যাওয়ার আগে` `আপনার অংশ`. 14px, 244px of text, so all five show at 390; at 340 and below use 13px and 6px padding, each at least 44px wide. Current one: `--sel-bg` fill, `--sel` text.
4. The group, then a 56px row `এরপর: {next group}`. A switch swaps the content, moves the page so the bar sits at the top, and uses `replaceState`.

| Group (H2) | Layout, top to bottom | Main |
|---|---|---|
| `জেলা পরিচিতি` | Text at 16/25; `নদ-নদী` names in one flowing line; `জেলা তথ্য বাতায়ন` link; `জেলার ভিডিও` with `তথ্য আসছে` as one row | none |
| `ব্র্যাক এই জেলায়` | `একনজরে ব্র্যাক` as a two-column fact list, values 24px, no tiles; women and men as one split bar; 240px map plate with type rows under it, a tap lights one type; programmes as folds; reports with `পিডিএফ আসছে`; the award as a name and two lines | `সব কেন্দ্রের তালিকা` |
| `প্রেক্ষাপট` | Risk text; plate with the worst-hit upazilas filled; risk rows with four small steps in `--text`, a tap moves the map; institutions as a photo rail; government work as folds; NGO names as running text | none |
| `যাওয়ার আগে` | BRAC's routes as stop lines; stay as rows; emergency numbers as 60px call rows; places as a tall photo rail; food as one wide photo with text | `{name} যাওয়ার পথ দেখুন` |
| `আপনার অংশ` | 112px stamp and button; `আমার নোট` with `নোট শুধু এই ফোনে থাকে।`; `ভুল চোখে পড়েছে? জানান`; `পাশের জেলা` outlines | `আমি এখানে গিয়েছি` |

`অফিস` opens D11, `জরুরি` jumps to the call rows. After a visit: toast `{name} জেলার সিল জমা হলো`, button becomes text `দেখা জেলার তালিকায় আছে` with link `সরিয়ে দিন`. **1024+:** column left; the sticky stage follows the group (photo, offices, risks, route, stamp), so the inline plates are not drawn.

### D10. District whose content is coming (62)
Same stage without a photo: outline, dusk ground, lights, clipped to the outline. H1, facts, the same four actions (`জরুরি ৯৯৯` calls). No section bar. One page, about two screens:
1. H2 `ব্র্যাক এই জেলায়`: type rows with counts; a tap lights that type on the stage above and brings it into view. Main `সব কেন্দ্রের তালিকা`.
2. H2 `জানেন কি?`: two or three true lines computed from data: `কেন্দ্রের সংখ্যায় {division} বিভাগের {n} জেলার মধ্যে {r} নম্বরে।` `চারপাশে {n}টি জেলা।` `আপনার জেলা থেকে সোজা পথে ~{km} কিমি।` `হাওরের জেলা।`
3. `এই জেলার তথ্য আসছে। আপনি কিছু জানলে আমাদের জানান।` with link `তথ্য জানান`. One sentence, no list of gaps.
4. `পাশের জেলা` outlines, then stamp and note as in D9. Leave out the upazila count for the eight metropolitan districts.

### D11. Offices, and one office
- **List** (`{name}: {n}টি কেন্দ্র`). Stage 38vh, all its lights; a tap picks one and moves its row to the top. Filter field `কেন্দ্রের নাম বা কোড` when there are over 20 rows; type chips, one at a time; rows grouped by upazila, 58px, name in English as BRAC gives it, type in Bangla; first 20, then `আরও ২০টি দেখুন`. Nothing found: `এই নামে কেন্দ্র নেই।` Marks: `অবস্থান আনুমানিক`, `অবস্থান জানা নেই`. No main button.
- **One office.** Stage close in, amber point, neighbours dim. H1 name (English); type; address or `তথ্য আসছে`; code; upazila. Main `পথ দেখুন` (D8, this office as the end); link `গুগল ম্যাপে খুলুন`; link `ভুল আছে? জানান`. Approximate: `অবস্থান আনুমানিক, তাই ঠিক জায়গার পথ দেখানো হচ্ছে না।`, main becomes `জেলা শহরের পথ দেখুন`. Unknown: `এই কেন্দ্রের অবস্থান এখনো জানা নেই।`, no main.
- **1024+:** list left, stage right, hovering a row lights its point.

### D12. খুঁজুন
No stage. Field focused, 52px, clear button. Before typing: `সম্প্রতি দেখেছেন` (last four), `আপনার কাছের জেলা` (home and its neighbours, with outlines), `সেবা ধরে` chips. Typing: `জেলা` rows, then `কেন্দ্র` rows, match in weight 600; Bangla or English, either spelling. None: `"{q}" পাওয়া যায়নি। বানান বদলে দেখুন। অফিসের নাম ইংরেজিতে লিখুন, যেমন Rajbari Sadar.` Main: none, results are the action. Works offline. **1024+:** a list dropping from the header field, arrow keys and Enter.

### D13. আমার দেখা
Stage: my districts filled `--m-mine`, amber outline, the rest dark. H1 `{n}টি জেলা দেখেছি`, `{n}টি বাকি`, main `জেলা যোগ করুন`.
1. Album by division: `ঢাকা {a}/{b}`, then a rail of 84px stamps, seen ones first in amber, the rest as dashed outlines in `--edge`. A tap opens the district. Division complete: its border glows on the map, `{division} বিভাগের সব জেলা দেখা শেষ`.
2. **Add mode:** `যেসব জেলায় গিয়েছেন, সেগুলোয় চাপ দিন।` A tap on a stamp or the map marks or unmarks it. Finish `হয়ে গেছে`.
3. `আমার নোট` (only if any), then `তথ্য জানান`.
- Empty: `এখনো কোনো সিল নেই। যেসব জেলায় গিয়েছেন, যোগ করে নিন।` with the album in dashed outlines, so the goal is visible. Never points here. **1024+:** stamps wrap in the column; hover lights the district.

### D14. তথ্য জানান
No stage. H1 `তথ্য জানান`. Labels above fields: `কোন জেলা` (filled in), `কোন অংশ`, `কী জানাতে চান` (5 rows). Main `জমা দিন`. Error under the field: `কী জানাতে চান, লিখুন।` Done: `লেখাটা এই ফোনে রইল। নমুনা সংস্করণে কিছু পাঠানো হয় না।`, then `আমার জমা দেওয়া` rows with `যাচাইয়ের অপেক্ষায়`. Offline changes nothing. **1024+:** one column, 560px.

## E. Motion and play

Canvas for map things, transform and opacity for the rest. Every set piece can be skipped with a tap. Never play one twice in a session unless asked.

| Moment | Trigger | What moves | Time | Reduced motion |
|---|---|---|---|---|
| 1. Lights from the Bay | First open of the day, or points file lands | Lights come on south to north; H1 and field are already there | 1.5s | All lit at once |
| 2. Home becomes the board | `মানচিত্রে উত্তর দিন` | Same canvas flies to the full stage; panel content fades and rises 8px | .7s camera, .2s fade | Cut |
| 3. **WOW: dusk over the district** | District page opens | Photo in daylight .5s; dusk rises inside the outline; lights come on type by type, .26s apart; the count ticks up to the total | at most 2.6s | Dusk and lights already on |
| 4. **WOW: the journey** | Two places set, or replay | Line draws; vehicle (bus, train or launch shape, 22px, turned along the path) runs it; each district lights and shows its name as it enters; centres within 2 km flash white, then stay magenta; the counter climbs | `clamp(2.6s, 1.8s + km x 9ms, 5.2s)` | Whole line, vehicle at the end, final numbers |
| 5. A clue narrows the country | Wrong answer or next clue | Picked district goes dark, lights outside the new area fade .4s, camera closes in .7s; old clue shrinks to one line, new one rises 12px | 1.1s | New state at once |
| 6. Found it | Right answer | Amber flare from the district, ring arcs fill one after another, 70ms apart, photo or lights appear | .9s | Amber fill, full ring |
| 7. The stamp lands | Visit marked | Stamp scale 1.6 to 1, turn -8 to 0 degrees, `--out`; its district turns amber on the map | .42s | Appears |
| 8. Shuffle | `চলুন কোথাও যাই` | Eight outlines flick past in the slot, slowing from 90 to 240ms, the last one stays | 1.3s | Straight to the result |

Small: press = 1px down, .12s. Chips and tabs .2s. Theme switch is instant except the icon turning .2s. No parallax, no looping animation, no sound. **Drawing budget:** static layers cached to one bitmap, moving things on a second canvas; pixel ratio capped at 2 (1.5 when `deviceMemory` is 2 or less); if frames drop below 30 a second, skip name labels first, then sparkles.

**Reasons to come back:** a new clue daily, yesterday's answer, a rank that resets on Sunday, a visible gap to the next rank, 64 stamps with division sets, unseen districts offered with a reason, any two offices turned into a journey.

## F. Pre-flight

- [ ] One magenta button per screen, counted in every state. Home's moves after the game is done.
- [ ] No small label above a heading, no stub lines, no left-border stripes, no emoji, no dash used as punctuation in any string.
- [ ] No number tiles, filled progress tracks, podium, confetti, glowing buttons, gradient text or blur glass. No two neighbouring sections share a layout, none sits in its own box.
- [ ] Amber never means "attention" or "error", only yours or selected.
- [ ] Every tap target is 44px or more, measured at 320, 360 and 390. Nothing scrolls sideways except rails.
- [ ] The first clue is visible without scrolling on a 360px-wide, 560px-tall view.
- [ ] No tap on a country map opens a page. Nothing scrolls inside something that scrolls. Every map action has a second way in (search, typed name, list, slider); the 60-second game is the one exception.
- [ ] Nothing under 13px, body 16px, checked in both themes with real Bangla (চাঁপাইনবাবগঞ্জ, ব্রাহ্মণবাড়িয়া).
- [ ] Both themes finished: canvas, photos, stamps, range input, focus ring, `theme-color`. No flash of the wrong theme on load.
- [ ] Every distance and time carries "~" and says how it was worked out. No timetable, fare or operator we do not have.
- [ ] Rail and river routes only where OpenStreetMap has a track or a service, with its credit visible. Sample names, sample photos, the Tangail draft and approximate positions labelled where they appear.
- [ ] Lights clipped to outlines on covers; Dhaka checked by eye in both themes.
- [ ] Reduced motion, Save-Data, offline, refused location and a missing map file each tried once. Back restores scroll, filter and text.

**For Mir's eye in the morning:** the dusk on Rajbari, the journey from Dhaka to Rajbari, light theme next to dark, whether the off-centre country on home feels right, and whether a near tap should count in the 60-second game.
