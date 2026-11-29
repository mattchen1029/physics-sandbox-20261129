# physics-sandbox-20261129

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mattchen1029/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mattchen1029/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleworks** — a 2D physics sandbox game. Build with beams, balls, boxes and rope on a dusk cliffside with a canyon in the middle, then watch it tumble: bridges sag and snap, towers sway and collapse, balloons rise, and a wind-up cart tries to drive across whatever you built. Three challenges give the play a goal: bridge the gap and hold the cart for 5 seconds, raise a tower past the 10 m line, and knock the star off its perch. The physics is a hand-written verlet engine (points, beams, balls, fixed 1/60 s steps, seeded and deterministic), with wood, steel and rope materials, strain glow before beams snap, dust, debris and confetti, and tiny WebAudio synth sounds — no libraries, no assets, no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — it plays offline in desktop Chrome, keyboard + mouse.

## Controls

- **1 Beam · 2 Ball · 3 Box · 4 Rope · 5 Pin · 6 Grab · 7 Eraser · 8 Blast**
- Drag to place beams, boxes and ropes; click to drop balls and pins
- **M** cycles wood/steel · **B** cycles ball type (rubber / iron / balloon)
- **Space** pause · **C** clear · **G** grid · **H** help · **W** wind · **R** new cart
- **Shift** = free placement (no grid snap)

## Screenshots

Staged deterministically from the game's own code (`?shot=cover|build|collapse|flight&seed=7`):

- `1-cover.jpg` — bridge mid-traffic with the cart crossing, tower on the left cliff
- `2-build.jpg` — half-built tower with a ghost beam preview mid-drag
- `3-collapse.jpg` — tower mid-collapse, beams snapping red, debris flying
- `4-flight.jpg` — cart launched off a ramp, mid-flight over the canyon

## Files

```
game/index.html        — canvas + toolbar DOM, loads ./src/main.js
game/src/main.js       — bootstrap, fixed-step loop, screens (title/play/pause/help)
game/src/config.js     — world size, gravity, materials, colours, tool defs
game/src/random.js     — mulberry32 seeded RNG (deterministic)
game/src/physics.js    — verlet world: nodes, beams, balls, step, collisions, breakage
game/src/tools.js      — toolbar tools, pointer placement, ghost preview, eraser/grab/blast
game/src/challenges.js — the 3 challenges + scoring + completion detection
game/src/particles.js  — debris/dust/confetti
game/src/audio.js      — WebAudio synth blips (no asset files)
game/src/render.js     — all canvas drawing: world, beams, balls, HUD, toolbar
game/src/shots.js      — ?shot= staged scenes, deterministic per seed
game/src/input.js      — keyboard + mouse state
main.ts                — copies game/+screenshots/ to /output, builds dossier.json
serve.ts               — static server on :8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rapid-raven-76&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
