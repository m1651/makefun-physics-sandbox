# Tumbleworks — a physics sandbox

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/m1651/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/m1651/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Tumbleworks** is an original 2D physics sandbox that runs offline in a desktop browser from static files — no network requests, no libraries, just a small impulse physics engine written for this game.

## Play

Open `game/index.html` (or serve `game/` with `node serve.ts` and open http://localhost:8080) and build: balls, crates, beams, wheels, ropes, balloons, bombs. Grab bodies and throw them around, flip gravity, call the wind, or shake the world with a quake.

## Challenges

- **Star Topple** — knock all 3 gold stars off their perches ($100 in-game points)
- **Sky Tower** — build a tower whose top rises above the sky line
- **Hoop Shot** — throw a ball through the golden hoop

## How it works

- `game/src/physics.js` — the engine: circles and oriented boxes, rod/rope/spring constraints, sequential-impulse collisions
- `game/src/world.js` — tools, spawning, challenges, particles, and the staged screenshot scenes
- `game/src/render.js` — canvas drawing; materials get texture from gradients, never images
- `game/src/input.js` — mouse/keyboard play and the build toolbar
- `game/src/audio.js` — every sound synthesized with WebAudio
- `game/src/shots.js` — deterministic scenes behind `?shot=start|build|collapse|result`
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
