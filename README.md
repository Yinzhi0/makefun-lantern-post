# Lantern Post — Dawn Mail Run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Yinzhi0/makefun-lantern-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Yinzhi0/makefun-lantern-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A small flight game for make.fun's best-flight-game contest. You are the dawn mail pilot of the
Ember Isles: thread the golden hoops round the lighthouse islands in the mail plane "Moth",
mind your fuel, hull and the crosswind, then land back on the Post Isle strip for a graded
postmaster's report.

## Play

Serve the folder (`node serve.ts`, then http://localhost:8080) or open `game/index.html`.
Three routes — First Light, The Long Round, Dusk Lanterns — with rising wind and tighter hoops.

- W/S or ↑/↓ pitch · A/D or ←/→ bank · SHIFT/CTRL throttle · hold mouse to steer · wheel = throttle
- G gear · F flaps · B brake · C cockpit/chase · P pause · R restart · M mute
- Landing on the strip mid-route refuels and repairs you; finishing every hoop and landing
  banks time, fuel and hull bonuses. Stall, belly landings, hoop clips and ditchings all cost hull.

## Source layout (`game/src/`)

- `config.js` — islands, lighthouses, routes, palettes
- `terrain.js` — deterministic heightfield shared by mesh, collisions and minimap
- `flight.js` — flight model, ground contact, landing grade
- `missions.js` — hoop passes, scoring, debrief maths
- `render3d.js` — software 3D renderer (islands, sea, beams, hoops) on a 2D canvas
- `cockpit.js` — the aeroplane, nose view and lit instrument panel
- `hud.js` — ALT/SPD/HDG, compass tape, mission card, minimap, overlays
- `input.js`, `audio.js` — keyboard/mouse, synthesized engine and effects (no audio files)
- `main.js` — state machine and game loop; `?shot=cover|approach|cockpit|harbour` poses
  honest mid-route frames for the entry screenshots

No libraries, no network requests, no assets: every pixel and sound is generated in code.
MIT licensed (see LICENSE).

SPDX-License-Identifier: MIT
