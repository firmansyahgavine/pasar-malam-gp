# Pasar Malam GP — Kart Cup of the Night Market

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/firmansyahgavine/pasar-malam-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/firmansyahgavine/pasar-malam-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete, original kart racer set at an Indonesian night market: eight
karts, five laps around a lantern-lit fairground circuit with striped
market stalls, palm trees, a bouncing crowd and a turning bianglala
(ferris wheel). Built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## Play

Open `game/index.html` in a desktop browser — it runs offline from its
own files, no network requests, no build step. Or serve it:

```sh
node serve.ts   # then http://localhost:8322/game/
```

Press **Enter** (or click) to race. You start 6th on the grid; cross the
line first after 5 laps to win the cup.

| Key | Action |
|---|---|
| ↑ / W, ↓ / S | drive, brake / reverse |
| ← → or A / D | steer |
| Shift / Space | drift — hold through a bend, release for a boost |
| E / Enter / click | use item |
| 1 / 2 / 3 (menu) | difficulty SANTAI / RAMAI / JAGOAN |
| P | pause |
| M | mute |
| R | restart race |

## The race

- **Track** — one closed spline circuit: ferris-wheel hairpin, stall-lined
  back straight, lantern S-bend, chequered start under the Pasar Malam GP
  banner. Grass slows you down; kerbs and centre dashes mark the line.
- **Items** — glowing `?` crates hand out a **Sambal Boost** (🌶 chilli
  speed), a **Payung Shield** (☂ umbrella that eats one hit), a
  **Petasan** (🧨 firecracker mine dropped behind you) and a **Magnet
  Koin** (🧲 coins fly to you). Trailing racers draw stronger items.
- **Coins** — Rp coin arcs on the racing line; every 5 coins trade for a
  mini-boost.
- **Rivals** — seven named AI racers (Bimo, Rara, Dimas, Ayu, Galih,
  Nadia, Rizky) follow the racing line with lane wobble, dodge mines,
  drift the bends and use their items; a gentle rubber-band keeps the
  pack honest without deciding the result.
- **HUD** — position, lap counter, live standings, minimap, race clock,
  best lap, speedometer, item slot and drift-charge meter; results table
  with finish times at the end.
- **Sound** — synthesised WebAudio: engine hum pitched by speed, pickups,
  boosts, stuns, lap chimes. No audio files.

## Layout

- `main.ts` — Node 22 entry program; `node main.ts` verifies the shipped
  files and writes `out/dossier.json`.
- `game/` — the playable game as static files (`index.html` + `src/`).
  `track.js` owns the spline circuit and scenery placement, `render.js`
  all drawing, `audio.js` the synth, `main.js` race logic, AI, HUD and
  screens. `?shot=grid|race|item|finish` renders deterministic race
  moments from the game's own code for the dossier screenshots.
- `screenshots/` — four real renders: the grid, mid-race, items in play,
  and the results.
- `serve.ts` — optional local play-test server.

## Licence

MIT — see `LICENSE`.
