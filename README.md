# Gilded Penguins — Aurora Air Rally

[![best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/qiebei/gilded-penguins-aurora-air-rally/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/qiebei/gilded-penguins-aurora-air-rally/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

Entry for the [make.fun best flight game competition](https://make.fun/c/best-flight-game-20261219-1200).

A penguin pilot in a black-and-gold propeller plane races three rival penguins through chains of
golden rings over an arctic sea at dusk. It is a pseudo-3D chase-view flight racer drawn on a
2D canvas: the plane, the pilot with goggles and a streaming scarf, the rings, islands,
lighthouses, ice spires, storm clouds, aurora and sea are all vector shapes. No images, fonts or
sound files are loaded. It runs offline from static files with no build step.

![Banking through a golden ring on a x5 combo](screenshots/1-play.jpg)

## How to play

Pick a course in the hangar, choose a livery and difficulty, and press **TAKE OFF**. After the
countdown, fly through the golden rings in order. The next ring pulses and has a beacon above it,
and the guide arrow at the top of the screen points to it with the distance. Every clean ring adds
to your combo multiplier, up to x9. A missed ring adds 3 seconds to your time and breaks the combo,
but your flight goes on. Collect krill stars for points and boost. Avoid storm clouds, ice spires,
islands, the sea surface and the turbulence behind rival planes. Cross the finish arch to see your
place, medal and score. If your hull reaches 0, the game is over.

## Controls

| Action | Keys / pointer |
| --- | --- |
| Bank left / right | ← → or A D |
| Climb / dive | ↑ ↓ or W S |
| Steer with the mouse or touch | Hold and drag. The pointer's offset from the centre of the screen acts as a joystick |
| Boost (uses boost fuel) | Shift or Space |
| Brake | Ctrl or B |
| Pause / resume | P or Esc |
| Mute | M |
| Restart the course | R |
| Hangar shortcuts | 1–3 pick a course, ← → change livery, ↑ ↓ change difficulty, Enter takes off |
| Results screen | Enter or N for the next course, R to retry, H or Esc for the hangar |

## Features

- **Three courses with their own look and hazards:**
  - **Golden Hour Bay:** a huge setting sun, lighthouse islands and a gold light path on the water.
  - **Aurora Night Run:** aurora ribbons, a moon, starfields, an ice-spire field and tighter rings.
  - **Storm Crown:** dark storm banks, lightning flashes with thunder, rain, many storm clouds and strong gusts.
- **Racing against three AI rivals:** Pip, Marlowe and Biscuit. Each has its own livery and pace.
  The progress rail shows them as penguin markers. Their prop wash shakes your plane and wears your hull.
- **Scoring:** combo multiplier up to x9 for consecutive clean rings, a "perfect" bonus for threading
  the centre of a ring, near-miss bonuses, and place, time and hull bonuses at the finish.
- **Flight systems:** a boost-fuel meter that rings and stars refill, braking, and wind gusts that are
  announced before they push you sideways. Collisions damage the hull and break your combo, with a red
  damage vignette and screen shake.
- **HUD:** time with penalties, score, progress rail, race position, combo, a radar strip of the
  course ahead, speed, altitude and heading gauges, hull and boost bars, a guide arrow to the next
  ring, popups and banners.
- **Hangar:** an animated backdrop of the selected course, a large parked plane, four liveries that
  change the plane's colours, course cards with best times and medals, three difficulties
  (Breeze, Gale, Tempest), a pilot log and a how-to panel.
- **Results screen:** time, rings hit, krill stars, top combo, score breakdown, a gold, silver or bronze
  medal, rival standings and confetti, with Next Course, Retry and Hangar buttons. Finishing a course
  unlocks the next one.
- **Sound:** synthesized with Web Audio. It includes an engine drone that follows airspeed, wind, ring
  chimes that rise in pitch with the combo, sparkles, crashes, gusts, thunder, a countdown and a
  finish fanfare. M mutes the sound.
- **Saved progress:** unlocked courses, best times, scores, medals, livery, difficulty and mute
  setting are kept in `localStorage`.
- **Deterministic courses:** `?seed=N` sets the seed for the layout of rings, stars, hazards,
  islands and gusts.
- **Screenshot staging:** `?shot=play|night|hangar|finish` runs the real simulation forward with
  an autopilot and stops at a staged moment. `?shot=pause` and `?shot=gameover` show the
  remaining overlays.

## Running it

```sh
node serve.ts            # then open http://localhost:8080
```

Or open `game/index.html` from any static file server.

To package the entry: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/`
and writes `dossier.json`.

## Development checks

- `node tools/sim-test.mjs` is a headless logic test. The autopilot flies every course on every
  difficulty, and the test checks rings, stars, score, standings, finish, crash handling and seeding.
- `node tools/cdp-shot.mjs` captures each `?shot=` scene in headless Chrome over the DevTools
  protocol and reports any console errors. Add `PLAY=1` to also drive the interactive game with
  key events. `python3 tools/to-jpeg.py` writes the JPEG screenshots.

## Layout

```
game/index.html, game/style.css
game/src/config.js    colours, liveries, rivals, difficulty, physics, course definitions
game/src/rng.js       seeded random numbers
game/src/course.js    course generation (rings, stars, hazards, gusts, islands, finish)
game/src/sim.js       race simulation, scoring, standings, autopilot
game/src/render.js    pseudo-3D world renderer
game/src/plane.js     the plane and penguin pilot drawn as vectors
game/src/hud.js       in-flight HUD
game/src/screens.js   hangar, results, pause, game over
game/src/audio.js     synthesized Web Audio
game/src/input.js     keyboard, mouse and touch
game/src/storage.js   localStorage progress
game/src/shots.js     ?shot= scene staging
game/src/main.js      boot, modes, main loop
```

## License

MIT. See [LICENSE](LICENSE).
