# 07 Five design laws, tested on the app

27 Dec 2026. Research and review; no app code was changed.

**Result:** proximity passes. Aesthetic-usability, the active user and cognitive load pass in part. **Similarity fails:** rows and chips that look the same do four different things. Twelve changes for the demo, mostly removals. The first one matters most: every district page opens by saying it has `০টি কেন্দ্র`.

**How it was tested:** 17 screens at 390x844 and 8 at 360x640 measured in Chrome on the running demo; six also seen at 320x568. "First screen" means what is fully visible above the bottom bar. Scripts, numbers and pictures: `C:/Users/Asus/Desktop/Brac/docs/screens-2026-12-27/laws/` (`measure.py`, `measure-390x844.json`, `states.png`). L2, L3, L5, L7, L10 and the arrows of L4 were tried by altering the open page: `try.png`.
**Not checked:** real users, a real phone, Chrome 84, a screen reader, Tangail by eye, the day theme beyond the "before" pictures, today's game after clue 1 and its result (the demo keeps one state for everyone).

Sources are marked **[read]** (page opened, read through a summarising tool) or **[seen]** (only in search results).

## 1. Aesthetic-usability effect: PARTLY
**Says:** people judge good-looking things as easier to use, and forgive small faults in them.
**Evidence:** in the first study 252 people rated 26 cash machine layouts **on paper; nobody used one**. Beauty and *apparent* ease correlated at 0.59, and most measures of real ease hardly at all. Familiarity scored higher than beauty, at 0.73. A later lab study (80 people, a working web shop) found the reverse: looks did not change how usable it seemed, but bad usability made it look worse. So looks help the first minute, not the tenth visit. NN/g warns that praise for the looks hides trouble in tests.
- [read] Kurosu & Kashimura 1995: https://chi1995.chistatic.hosting.acm.org/proceedings/shortppr/mk_bdy.htm
- [read] NN/g: https://www.nngroup.com/articles/aesthetic-usability-effect/
- [seen] Tuch et al. 2012: https://research.google/pubs/is-beautiful-really-usable-toward-understanding-the-relation-between-usability-aesthetics-and-affect-in-hci/

**The app:** the look is strong and calm; vivid magenta covers 9% of home's first screen, and most of that is the button. But in one place beauty costs truth: the lights come on one type at a time and the printed total counts up with them. On this computer Dhaka read `০টি কেন্দ্র` for 1.7 seconds and was right (489) only after 4.8. Two of our own "before" pictures caught it: Bogura with 0 above a row that says 73, Rajbari with 35 instead of 38. (L1)
**For the client meeting:** "beautiful" is not proof. Give one person three tasks and watch without helping: find an office in your district, play today's game, get from your district to Dhaka.

## 2. Law of proximity: PASS, two slips
**Says:** things close together are seen as one group.
**Evidence:** solid as perception; Wertheimer showed it with rows of dots in 1923. He also showed that groupings can compete, and similarity can win. NN/g adds that it holds only if the group is real. There is no proven pixel ratio; the 2:1 I use as a floor is a working rule.
- [read] Wertheimer 1923: https://www.yorku.ca/pclassic/Wertheimer/Forms/forms.htm
- [read] NN/g: https://www.nngroup.com/articles/gestalt-proximity/

**The app:** space above a heading against space below it:

| Screen | Above / below | Ratio |
|---|---|---|
| Home, main sections | 56 to 59 / 12 to 14 | over 4:1 |
| District groups | 32 / 8 | 4:1 |
| My visits | 30 / 12 | 2.5:1 |
| Games hub, `ঝটপট খেলা` | 28 / 14 | 2:1, the weakest |

Slips: the weekly list sits **between** the first game and the other two (L5). `ভুল চোখে পড়েছে? জানান` is 16px under the private note, so it reads as part of the note (L11).

## 3. Paradox of the active user: PARTLY
**Says:** people don't read instructions. They start at once with what they already know, even when a minute of learning would save time.
**Evidence:** watching people learn office software at IBM in the early 1980s. Strong as an observation, old, and not measured on phones. NN/g repeats it without figures.
- [seen] Carroll & Rosson 1987, "Paradox of the active user", in *Interfacing Thought*, MIT Press: https://typeset.io/pdf/paradox-of-the-active-user-2nnfw86642.pdf (the file came back empty)
- [read] NN/g: https://www.nngroup.com/articles/paradox-of-the-active-user/
- [seen] Laws of UX: https://lawsofux.com/paradox-of-the-active-user/ (would not open)

**The app, good:** no tour, no sign-up wall in the demo, the clue is playable from home in one tap, a tap on the map in today's game counts only after you confirm it, and each game has at most two lines of rules.
**The app, weak:** in `কত দূর?` the magenta button works before you have guessed. The slider stands at 20 km while every answer is between 40 and 420, so pressing it at once loses the round; my first press was 322 km off (L6). On the map the only instruction, `কোনো জেলায় চাপ দিন।`, comes last, under two rows of controls (L12).

## 4. Cognitive load: PARTLY
**Says:** working memory is small. Effort spent on the interface is not available for the content.
**Evidence:** Sweller's 1988 paper is about pupils solving problems, not screens. Applying it to interfaces is a sensible analogy, and critics note that load is hard to measure directly. Counting choices is my stand-in, not a measure of load.
- [seen] Sweller 1988, *Cognitive Science* 12(2): https://doi.org/10.1207/s15516709cog1202_4 ; [read] notes on it: https://notes.andymatuschak.org/z9oJyCh2UgEHU1LrkqNGDxm
- [read] NN/g: https://www.nngroup.com/articles/minimize-cognitive-load/
- [seen] a critique: https://link.springer.com/article/10.1007/s11251-009-9110-0

**The app:** things to tap on the first screen at 390, with header and bar, without zoom and map credit:

| Screen | Choices | Clear main action in view? |
|---|---|---|
| Home / Games hub | 11 / 11 | yes / yes |
| Today / How far | 10 / 12 | the map, by design / yes |
| Map | 14 | the map |
| Rajbari | 17 | **no**: four equal tiles over five tabs |
| Bogura | 16 | **no**: the magenta button is at 1,048px, off screen |
| Journey, empty | 16 | the empty field |
| Search | 18 | the field |

Home is good at the top and long below: 2,273px, 7 headings of the same size, 46 things to tap.

## 5. Law of similarity: FAIL
**Says:** things that look alike are taken to be alike and to behave alike.
**Evidence:** same 1923 paper; solid. NN/g: colour groups more strongly than shape, and something that looks tappable but isn't misleads. Mostly shown by example, not experiment.
- [read] Wertheimer, as above; [read] NN/g: https://www.nngroup.com/articles/gestalt-similarity/

**The app:** 43 different looks for things you can tap inside pages, counting every mix of fill, border, text and icon, chosen states included. Many are fair (a stamp is not a button). These are not:
- **One row, four behaviours.** The hairline row with a name left and a value right opens the map (home), switches lights and throws the page to the top (`ব্র্যাক ব্যাংক ৬`), picks a risk, or does nothing (`জেলার ভিডিও`, reports, places to stay). Only office rows and `এরপর` have an arrow. (L4, L8)
- **One chip, two behaviours.** The outlined chip filters in place on the map, in the office list and under `সব জেলা`, but leaves the page on home (`হাওর`) and in search. (L2)
- **The game ring** is a button in the bar and a dead ornament beside the heading, on the same screen. (L7)
- **Two tabs look chosen.** `খেলা` has the bright label on every page, and when you are there nothing in it turns amber. (L9)

## Ranked changes
Fixes name files under `src/`. S = under an hour, M = half a day at most, for one developer (a guess).

| Id | Screen | Law | Problem, measured | Exact fix | Size | When |
|---|---|---|---|---|---|---|
| **L1** | All 64 districts | Aesthetic | Total starts at 0, right after 4.8s in Dhaka | `features/district/DistrictPage.tsx`: `lineFor(d, …)` instead of `{ ...d, point_total: dusk.count }`; drop `count` from `use-dusk.ts`. The lights still come on one by one | S | demo |
| **L2** | Home, search | Load, similarity | 46 taps, 2,273px. `মানচিত্রে কী দেখবেন?` repeats the map's own chips, `পুরো মানচিত্র খুলুন` repeats the tab | `features/home/Browse.tsx`: remove both, keep the OpenStreetMap line. Result: 34 taps, 1,828px. `features/find/FindPage.tsx`: the services become rows with count and arrow under `আপনার কাছের জেলা`, not chips (08-NAV-PATTERNS B4 wants them in view on that page: check the order together) | M | demo |
| **L3** | All districts | Load | Four equal tiles, no main action in view | `District.module.css`: first tile `কেন্দ্র` gets `background` and `border-color: var(--act)`, `color: var(--on-act)`; no height added. Then remove `সব কেন্দ্রের তালিকা` (`Coming.tsx`, `Brac.tsx`) and make the route button in `Visit.tsx` plain, so there is one magenta | S | demo |
| **L4** | All districts | Similarity | Type rows look like links but switch lights; on the 62 short pages a tap jumps to the top | `TypeRows.tsx`: each row a `Link` to `href.offices(d.slug)` with `state={{ type: t.id }}` and `Icon right` 20px in `--soft`. The list already accepts that state and lights only that type. Remove `type` and `onType` from `DistrictPage`, `Coming`, `Brac` | M | demo |
| **L5** | Games hub | Proximity | Weekly list between game 1 and games 2, 3. The 60-second card is cut off at 780px (it ends at 851) | `features/play/HubPage.tsx`: move the `.rank` link below the short games. With L7 the card then ends at 714, whole, at 390x844 (at 360x640 it is still cut) | S | demo |
| **L6** | How far | Active user | Main button works at the starting 20 km; no answer is under 40 | `features/play/FarPage.tsx`: until the slider or a button moves, show `দাগ টেনে দূরত্ব ঠিক করুন` in a 48px slot instead of the button, as today's game does. Reset for each pair | S | demo |
| **L7** | Home, hub | Similarity | Two rings on one screen, one is dead | Remove `GameRing` from the heading in `home/Today.tsx` and `HubPage.tsx`. Keep it in the bar and on the win | S | demo |
| **L8** | Districts | Similarity | Static rows have the same line and 48 to 52px height as links | `District.module.css`: `.rows p` and `.know li` lose `border-bottom`; `.rows p` min-height 40px. Rule: a line plus an arrow, phone or fold sign means you can tap | S | demo |
| **L9** | Bar | Similarity | `খেলা` is always bright, never amber when chosen. Its "not played" dot is amber, which should mean yours or selected | `AtlasShell.module.css`: delete `.bar .play { color }` and turn the ring icon `--sel` when current. `GameRing.module.css`: `.dot` background `var(--text)`. **Overlaps with B1 in 08-NAV-PATTERNS: build once, there** | S | demo |
| **L10** | Own district | Load | "Mine" said four times: amber outline, stamp, tile, tab. The tile only opens the tab below it | `DistrictPage.tsx`: no fourth tile when `own`; three columns | S | demo |
| **L11** | 62 short districts | Proximity | Two links to the same form, 399px apart, one inside the note's group | `Yours.tsx`: show `ভুল চোখে পড়েছে? জানান` only when `d.has_guide`, and move it below the neighbours. Short pages keep `তথ্য জানান` | S | demo |
| **L12** | Map | Active user | The one instruction is the last line, below two rows of controls | `features/map/MapPage.tsx`: help line above `Segments`, in `--text`, for কেন্দ্র and ভূপ্রকৃতি. Same height | S | demo |
| L13 | Map | Load | A sideways row of type chips; most are off screen | One button, `ধরন: সব`, opening a list with counts | M | later |
| L14 | Rajbari | Load | Four rows say something is on its way: 1 video, 3 PDFs | Join the reports in one line until files arrive. BRAC decides, since the titles are theirs | S | later |
| L15 | All | Similarity | 43 looks | Three kinds of row (opens, folds, static) and two chips as shared parts in `ui/kit`, used everywhere | L | later |

**If time is short:** L1, L3, L4, L5, L6. They touch what the client will tap first.
**For Mir's eye:** the magenta tile on a district (L3). It rests on my assumption that the office list is what staff come for. If it is the journey, colour `পথ` instead. It also overrules D9 in the spec, where a tap on a type lights the map; the list page does that now.

## Leave alone
- **The map with its lights, the photo in the outline, the evening effect.** This is the first impression. L1 changes only the number.
- **The top of home.** One question, one field, one clue, one button, and it fits at 360x640.
- **The confirm step in today's game** and its price on the button (`১ পয়েন্ট কমবে`).
- **Spacing.** 32 above and 8 below works. Don't tune it.
- **Five groups in a district.** They fit and hide nothing. A long page would undo what the spec fixed.
- **No tour or welcome screens.** The active user would skip them.
- **Colours.** On the screens I saw, the two meanings hold except for the dot (L9). There is no measured reason to cut the pink on the map.
