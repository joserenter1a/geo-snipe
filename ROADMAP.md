# Roadmap

> **Current focus: gameplay.** Everything below "Later" is parked until the core game feels right.
> Monetization notes are written down here so they aren't lost, not because we're working on them.

## Now: perfect the gameplay

### Open questions from playtesting so far
- [ ] **Test on real phones.** Pinch zoom, haptics, sound, the scope hold/drag/✕ flow, and one-thumb vs. two-hand play have only been tested in a headless browser.
- [ ] **Extreme difficulty pool.** It's currently all ~7,000 places with 5k+ people, many of them unfamiliar census-designated places (e.g. "Casa de Oro-Mount Helix, CA"). Options: a population floor of ~20k, weighting toward larger towns, or keeping it brutal on purpose.
- [ ] **Odd Pin Drop targets.** Suburb CDPs like "Spring Valley, NV" can come up. Consider applying the Easy-snipe rule (skip cities within 25 mi of a bigger one) to Pin Drop's target tiers too.
- [ ] **Scoring curve.** `5000 × e^(−miles/500)` is used for both modes. Check whether it feels fair, especially for Extreme snipes and Alaska/Hawaii.
- [ ] **Inland orientation.** Without borders, inland areas are featureless. The translucent scope surround, dot texture and minimap help. Revisit if playtesters still feel lost (e.g. faint grid lines when zoomed).
- [ ] **Scope sway tuning.** Sway is in `src/game/sway.ts` (breath length, out-of-breath penalty, fatigue) and per-mode miles in `SWAY_MILES` (`src/game/snipe-settings.ts`: Easy 20, Daily 28, Extreme 50). Measured on Easy: no breath-hold misses by ~13 mi on average, holding breath ~2 mi, out of breath ~24 mi. Breath hold halved to 1.25s (Dec 18). Aim inertia + movement agitation (`AIM` in `src/game/sway.ts`): measured on Easy, slow controlled drag ~12 mi, violent flick then fire ~62 mi, flick then settle 1s ~16 mi. Shot clock per round in `SHOT_CLOCK` (`src/game/snipe-settings.ts`) (Easy/Daily 15s, Extreme 20s). Speed bonus up to +1,000/round (`speedBonus` in `src/game/scoring.ts`), so City Snipe totals are out of 30,000; grades are percentages of the max. Check on real phones whether holding STEADY with a second finger is comfortable.
- [ ] **Scope feel.** Drag direction (the aim follows the finger, like a rifle), the 90px touch lift, default scope power (4×), the 220ms hold-to-fire threshold.
- [ ] **Pinch zoom in City Snipe on touch.** One finger is reserved for the scope; full two-finger pinch/pan would need custom gesture handling.
- [ ] **Sound on by default?** Mute is remembered, but first-time players hear sound immediately.
- [ ] **Auto-zoom on reveal.** Capped at 2.5× so there's context; check this feels good for near misses.

### Gameplay additions to consider
- [x] Daily City Snipe: five cities for everyone, ramping from two major cities to two regional cities to a town. City Snipe is now the featured mode on the landing page.
- [ ] Streaks and stats (games played, average score, best streak, score distribution)
- [ ] More modes or variants (timed rounds, state-capitals pack, "hard mode" without AK/HI)

## Later: duel mode
- Head-to-head play against another user (the original plan; solo modes came first).
- **Built so far (vs bots):** City Snipe duels (`src/components/DuelUi.tsx`) against RNG bots with Rookie/Marksman/Elite/Legend skill (`src/game/bot.ts`). Player name and W/L record are saved locally. For real opponents, swap the bot's pre-rolled `BotRound`s for the other player's shots from the server; the rest of the duel UI stays.
- Needs a backend (e.g. Supabase or Cloudflare Workers + D1) and accounts.
- The server must pick targets and score guesses, so players can't cheat. The game logic in `src/game/` has no UI code and can be reused there.
- Leaderboards go on the landing page (`src/components/Home.tsx`), which has a "High scores · coming soon" placeholder section for them.

## World expansion
- [x] Global map (`src/regions/world.ts`): every mode plays on Global or US, picked at the top of the menu. Distances (scoring, scope sway, bot misses) stretch ×3 on the world map.
- [ ] More regions (single countries) plug in the same way: outline, projection, city list, target tiers.
- [ ] Search could also match GeoNames alternate names (e.g. "Munich" / "München") and country codes.

## Later: growth and monetization (parked)

### Grow first
Money follows daily active players. Before monetizing:
- Share loop: emoji share text with a link back (exists for the daily).
- Retention: streaks, stats, installing to the home screen (a PWA), daily City Snipe.
- Launch: r/geography, r/WebGames, Show HN, geography-teacher communities. City Snipe bullseyes make good short-video clips.

### Revenue options (roughly in order)
| Option | When | Notes |
|---|---|---|
| Display ads | Early, small | Start with AdSense. Game-focused ad networks pay more once traffic grows. Only between rounds / on the results screen, never over the map. |
| Premium tier (~$2–4/mo or ~$20/yr) | Once there are regulars | No ads, unlimited Extreme, archive of past dailies, detailed stats/heatmaps, extra modes. |
| Cosmetics | With duel mode | Scope skins, crosshairs, pin designs, confetti/grade-stamp effects. Cosmetic only, never pay-to-win. |
| Classroom / education | Niche, strong fit | Teacher game codes, class results. Mind children's privacy (COPPA). |
| Sponsorships | With an audience | Tourism boards / travel brands sponsoring themed weeks; stronger after world expansion. |
| Licensing / acquisition | Later | Publishers license or buy daily games (e.g. NYT and Wordle). |
| App stores | Optional | Wrap the web app for iOS/Android; Apple and Google take 15–30%. |

### Checklist before charging money
- [ ] Pick a final name and check trademarks/app-store names ("Pin Drop" is a placeholder; stay clearly distinct from PinPoint USA).
- [ ] Keep the GeoNames CC BY 4.0 credit (commercial use is allowed). The `us-atlas` outline is US Census data, which is public domain.
- [ ] Cookie consent for ads (GDPR/UK; CCPA in California).
- [ ] Generate dailies and score duels on the server once anything is paid or ranked.
