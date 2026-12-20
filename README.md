# Aurora Rescue — 极光救援

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/gengwong633/aurora-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/gengwong633/aurora-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A polar-night rescue flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

A distress flare burns over a snowbound camp. You fly a red-and-white rescue
ski-plane under a green-violet aurora, over a frozen lake, pine belts and
cabins with lit windows — one sortie, three jobs:

1. **Aurora rings** — thread five glowing rings in order over the lake.
2. **Supply drop** — release the crate into the flare circle over the camp,
   scored by accuracy in metres.
3. **Ice landing** — bring her home to the torch-lit strip: aligned, gentle
   sink, below stall speed. Greased, firm or hard — the hull remembers.

Throttle and turn discipline are the game: climb bleeds speed, banked turns
bleed energy, full throttle drinks fuel, the stall drops the nose with a
horn, and a crosswind walks you off the torch line on final. Pick **Calm**
or **Blizzard** on the title screen. The debrief grades the sortie S/A/B/C
with a flight log; crashes, ditchings and dry tanks each end the night
their own way.

## Play

Static files, no build step, no network. Serve the folder and open it:

```sh
node serve.ts        # http://localhost:8080
```

| Control | Action |
| --- | --- |
| W / S or mouse wheel | throttle |
| ← / → or A / D | bank and turn |
| ↑ / ↓ | climb / descend |
| Mouse position | steer |
| SPACE | release supply crate |
| C | chase / cockpit camera |
| M | mute |
| P / Esc | pause |
| ? | help |
| R | restart sortie |

Rotate at 34 m/s. Stall below 27 m/s. Land with sink under 2.2 m/s for a
greased arrival.

## Layout

- `game/index.html` — the page; everything under `game/` is offline static.
- `game/src/config.js` — palette, flight tuning, mission layout.
- `game/src/world.js` — seeded terrain: lake, pine belts, cabins, peaks.
- `game/src/state.js` — sortie state, scoring, grades.
- `game/src/input.js` — keyboard and mouse.
- `game/src/flight.js` — flight model: stall, overspeed, fuel, wind, landings.
- `game/src/missions.js` — rings, supply drop, objectives.
- `game/src/camera.js` — chase/cockpit camera and projection.
- `game/src/render-sky.js` — aurora, moon, stars, far peaks.
- `game/src/render-ground.js` — snowfield, ice lake, forest, cabins, strip.
- `game/src/render-objects.js` — rings, crate, spray, snow streaks, shadow.
- `game/src/render-plane.js` — the ski-plane, chase and cockpit views.
- `game/src/instruments.js` — lit gauge strip and mission HUD.
- `game/src/screens.js` — title, debrief, loss, pause/help.
- `game/src/audio.js` — synthesised engine, wind and one-shots (WebAudio).
- `game/src/shots.js` — staged states for the screenshots (`#shot1`–`#shot4`).
- `game/src/selftest.js` — headless core-flow checks (`#test`).
- `game/src/main.js` — entry point and game loop.
- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game at 1280×720.

## License

MIT — see `LICENSE`.
