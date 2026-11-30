# Ember Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/0xk1xHunter/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/0xk1xHunter/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original 2D canvas fighting game for the make.fun bounty
`best-two-player-fighting-game-20261129-1200`. Two fighters share one
screen in a dusk arena: **Pyra, the Ember Brawler** (flame, throws a
fireball) against **Gale, the Storm Duelist** (storm, lunges in a rush).
Best of 3 rounds, 60 seconds a round, with health bars, a special meter,
blocking, hit stun, knockback, particles and screen shake — and a winner
screen with a rematch key.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
open http://localhost:8080). No network, no build step, no files outside
`game/`.

| | Player 1 — Pyra | Player 2 — Gale |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch / block | S | ↓ |
| Punch | F | , |
| Kick | G | . |
| Sweep (crouch + kick) | S + G | ↓ + . |
| Special (50 meter) | H — Ember Wave fireball | / — Storm Rush dash |

Meter fills as you land hits (and a little when you take them). Blocking
stops most attacks for 1 chip damage, but a low sweep beats a standing
guard — crouch to block it. Enter starts and rematches, P pauses,
M mutes, click also starts.

## Deterministic screenshots

`?shot=start|play|end&seed=N` stages a fixed scene from the real rules:
`start` is the title screen, `play` a mid-fight exchange, `end` a K.O.
and the winner screen. The same seed always renders the same frame.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and game loop
- `game/src/config.js` — constants and the attack table
- `game/src/world.js` — the fixed-step fight simulation and round flow
- `game/src/fighters.js` — fighter state and move definitions
- `game/src/render.js` — canvas drawing: arena, fighters, HUD, overlays
- `game/src/input.js` — keyboard input for both players
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/random.js` — the seeded RNG
- `main.ts` — hands the entry in (copies `game/` and `screenshots/`,
  writes `dossier.json`); `serve.ts` — a tiny local static server

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=w34dmtzc&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
