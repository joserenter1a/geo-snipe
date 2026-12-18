# geo-snipe

A map game: a blank US map with no borders, no labels, just the coastline. Find cities on it,
scored by how many miles off you are. Mobile-first, playable on desktop.

> The app is called **Geo Snipe** (`APP_NAME` in `src/config.ts`); **Pin Drop** is the name of one of its game modes.

## Game modes

**🎯 City Snipe** (the featured mode): we name a city, you shoot where it is.
Press and hold to raise a sniper scope, release to fire.

- **Daily Snipe:** five cities, the same for everyone each day: two major cities, two regional ones, one town. Progress is saved; the result is shareable.
- **Easy / Extreme:** unlimited games. Easy uses ~120 major cities; Extreme uses any of ~7,000 cities and towns.
- **⚔️ Duel:** head to head over five cities, highest total wins. For now the opponent is a bot (Rookie → Legend skill) that rolls its shots with RNG. Real players come later.

The scope is the skill part:

- **Sway:** the aim drifts in a figure-8. Hold your breath (Shift/Space, or the 🫁 button with a second finger) to steady it, for 1.25s before you run out.
- **Inertia:** the scope lags and overshoots fast finger movement, and flailing adds sway. Slow, controlled drags win.
- **Shot clock:** 15s per shot (20s on Extreme). If it runs out while scoped, the rifle fires itself. Fire fast for a speed bonus of up to +1,000, scaled by accuracy.

**📍 Pin Drop:** the inverse. A pin sits on the map; type the city you think it is.

- **Daily:** five cities, the same for everyone.
- **Practice:** unlimited games.

Scoring: `5000 × e^(−miles / 500)` per round, five rounds per game.

## Getting started

Requires Node 20+.

```sh
npm install
npm run dev        # http://localhost:5173, also served on your LAN for phone testing
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload (`--host`, so phones on the same Wi-Fi can open it) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run the unit tests (Vitest) |
| `npm run build:cities -- <cities5000.txt>` | Rebuild the city list (see below) |

Testing on a phone over the LAN works, but browsers block the share
sheet on plain `http`, so **Share result** falls back to copying. It works properly once deployed on `https`.

## Tech stack

- **Vite + React + TypeScript**: no backend, everything runs in the browser.
- **d3-geo** (`geoAlbersUsa`) projects the map; **us-atlas** + **topojson-client** provide the land outline; **d3-zoom** handles pinch/scroll zoom.
- **Web Audio** for synthesized sound effects (no audio files), canvas confetti, and CSS/SVG animations.
- **localStorage** for daily progress, settings, player name and duel record (keys prefixed `pindrop:v1:`).
- Hash routing (`#snipe-daily`, `#duel`, …), so any static host works with no rewrite rules.

## Project layout

```
src/
  game/         Game logic with no UI: scoring, puzzles (seeded dailies), sway/inertia physics,
                duel bots, storage. Unit-tested; reusable on a server later.
  regions/      Map regions (US, World): outline, projection, city tiers, distance scale.
  components/   React UI: Home (landing), SnipeGame, DuelUi, Game (Pin Drop), MapView, ScopeOverlay…
  fx/           Sound, confetti, ratings and grades, count-up animations.
  data/         cities-us.json (generated), US state names.
scripts/        build-cities.mjs: GeoNames → cities-us.json. build-world-cities.mjs and
                build-world-map.mjs: the Global map's cities and outline.
```

## Tuning

| What | Where |
|---|---|
| Scope sway per mode, shot clock | `src/game/snipe-settings.ts` |
| Breath hold, fatigue, inertia and agitation | `src/game/sway.ts` (`SWAY`, `AIM`) |
| Score curve, speed bonus | `src/game/scoring.ts` |
| Grades, ratings | `src/fx/rating.ts` |
| Bot skill levels | `src/game/bot.ts` (`BOT_SKILLS`) |
| City tiers (what counts as major, regional, town) | `src/regions/us.ts` |

## City data

`src/data/cities-us.json` is generated from GeoNames' `cities5000` dump (every place with 5,000+ people):

1. Download and unzip https://download.geonames.org/export/dump/cities5000.zip
2. `npm run build:cities -- /path/to/cities5000.txt`

The Global map uses `src/data/cities-world.json` (places with 50,000+ people, from `cities15000`)
and a simplified world-atlas outline, `src/data/world-land.json`:

1. Download and unzip https://download.geonames.org/export/dump/cities15000.zip
2. `npm run build:world-cities -- /path/to/cities15000.txt`
3. `npm run build:world-map` (only needed if the outline's simplification changes)

Dailies index into these lists, so **regenerating them changes future daily puzzles**.

## Deploying

Hosted on **Vercel**. `vercel.json` pins the build (`npm run build` → `dist/`) and caches the hashed
files in `dist/assets/` for a year. The game uses hash routing, so no rewrite rules are needed.

- **Setup (once):** on vercel.com, *Add New → Project*, import this GitHub repo, and deploy. The settings come from `vercel.json`.
- **After that:** every push to `master` deploys to production, and every other branch gets its own preview URL (handy for testing on a phone over `https`).
- **From the command line instead:** `npx vercel` (preview) or `npx vercel --prod`.

## Roadmap

See [ROADMAP.md](ROADMAP.md): gameplay tuning now; real-player duels, leaderboards and world maps later.

## Credits

- City data © [GeoNames](https://www.geonames.org/), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The attribution must stay in the app.
- Map outline from [us-atlas](https://github.com/topojson/us-atlas) (U.S. Census Bureau data).
