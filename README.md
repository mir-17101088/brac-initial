# BRAC district app (demo)

A phone-first web app for BRAC staff: 64 districts of Bangladesh on one living map, with BRAC's offices, a daily guessing game, journeys between places and a record of the districts you have visited. In Bangla.

**This is a client demo.** It runs on sample answers inside the project. There is no real server, sign-in or user behind it.

## See it

You need [Node 24](https://nodejs.org). The first two commands are needed once:

```
corepack enable
pnpm install
pnpm demo
```

Then open http://localhost:8090. A phone on the same Wi-Fi can use the second address the last command prints. On Windows, double-clicking `OPEN-DEMO.cmd` does the last step too. If `pnpm` is not found, write `corepack pnpm` instead.

## What to show

1. **Home.** Today's clue, your own district, and `চলুন কোথাও যাই` for somewhere new.
2. **Rajbari** and **Tangail**, the two districts with full text. Rajbari's is BRAC's own; Tangail's is a draft and says so.
3. **Any other district.** Its offices, true facts worked out from the data, the way there, and a stamp when you have been.
4. **The games** (`খেলা`). Today's district counts for the weekly list; the 60-second game and `কত দূর?` are for a spare minute.
5. **A journey** (`পথ`), for example Rajbari to Dhaka.

## Put it online

The repository is ready for Vercel: import it and deploy, no settings to change (`vercel.json` has them; if Vercel asks for a Node version, choose 24). The sample answers are built in, so there is no server to run. Every visitor starts fresh, and their visits and games stay in their own browser. Search engines are told not to list it.

## Good to know

`?theme=light` or `?theme=dark` at the end of an address forces the day or night look.

## What is only for the demo

- Names and points on the weekly list, the visits already marked and the signed-in person are samples.
- Photos are stand-ins from Wikimedia Commons, each with its credit.
- 62 districts have no text from BRAC yet.
- Local emergency numbers have not been checked, so the app shows 999 and 102 only.
- Six daily clues exist; after six days they repeat.
- Distances follow the mapped roads, times are estimates, and the Sundarbans and Kaptai Lake are not drawn yet.

## For developers

Start with [docs/handoff/START-HERE-ATLAS.md](docs/handoff/START-HERE-ATLAS.md): folders, endpoints, game rules, licences and how to connect a real server. Design decisions are in [docs/design-review](docs/design-review).

Map data © OpenStreetMap contributors (ODbL). Anek Bangla font: SIL Open Font Licence.

Design and front end: Mir Rownak, for BRAC.
