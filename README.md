# Kestrel's Veil — Survey of the Shattered Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/FOX0740/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/FOX0740/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game for the make.fun
"best space exploration game" bounty. Pilot the survey skiff **Kestrel**
through the Shattered Reach: scan anomalies, land on six original worlds,
mind your fuel and hull, and bring 100 survey data home to Lantern Station
before Sol 12 ends.

## How to play

- **W / S** — thrust / cut the engine (drift is real — brake early)
- **A / D** — turn the ship
- **Mouse click** — set a course; the autopilot flies you there
- **SPACE** — scan for anomalies when close to a world (−3 fuel)
- **E** — land on a world to chart it, or dock at Lantern Station
- **M** — mute · **P / Esc** — pause · **R** — restart · **H** — help

Fuel burns when you thrust. Dock at Lantern Station to refuel and repair.
Solar flares near the star Ember, the asteroid belt, and the pull of the
Quiet Maw are all dangerous. Scanning a world's Thermal Vent tops your
tanks up — discoveries change the next move.

Win by gathering 100 survey data and docking at Lantern Station. Lose if
the hull reaches 0, the fuel runs out adrift, or Sol 12 ends.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules are plain
static files. Screenshots are staged with `?shot=title|flight|discovery|charted&seed=1`
(see `shots.json`); each scene plays the real rules forward with the
autopilot, so every screenshot is a real render of the game.

## Layout

- `game/src/config.js` — tuning numbers and the six worlds
- `game/src/random.js` — seeded random generator
- `game/src/world.js` — the star system: orbits, asteroids, flares
- `game/src/ship.js` — ship physics and the autopilot
- `game/src/input.js` — keyboard and mouse
- `game/src/scan.js` — scanning, landing, docking, the discovery log
- `game/src/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/src/render.js` — canvas drawing: space, worlds, ship, effects
- `game/src/hud.js` — status bars, minimap, log panel, screens
- `game/src/shots.js` — screenshot staging
- `game/src/main.js` — game loop, state machine, boot
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library

## License

MIT — see `LICENSE`.
