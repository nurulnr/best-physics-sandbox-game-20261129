[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/nurulnr/best-physics-sandbox-game-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/nurulnr/best-physics-sandbox-game-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# TUMBLEWORKS — Build, Break, Bounce

A complete, original physics sandbox game for the [make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build with beams, balls, wheels, ropes, crates and TNT in a custom 2D physics engine — gravity, collisions, pin joints that snap under stress, explosions — then test what you built against three challenges.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open it in desktop Chrome. No network request, no build step.

- **Mouse** builds and drags; scroll spins a grabbed part.
- **Keys 1–8** pick tools: Grab, Beam, Ball, Wheel, Rope, Crate, TNT, Erase.
- **Space** pauses, **R** restarts, **M** mutes, **C** clears the field.
- **Run** starts the current challenge; drag a beam to lay it, ends pin to nearby parts.

## The three challenges

- **Tower Trial** — build above the gold line, then hold the tower through a 10-second quake. Score is the tallest height held.
- **Bridge Run** — bridge the gap, then send the cart across to the flag. Score is how far the cart rolls.
- **Wreck Yard** — knock the castle flat with balls and TNT. 80% collapsed wins.

## What's inside

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` + `game/style.css` — the page and its interface styling.
- `game/src/physics.js` — the custom engine: circles and boxes, impulse collisions with friction, breakable pin joints.
- `game/src/parts.js` — part factories and the preset tower and castle.
- `game/src/levels.js` — the three challenges and how each one scores.
- `game/src/render.js` — all canvas art, drawn in code; no image files.
- `game/src/audio.js` — WebAudio synth sounds (thuds, snaps, booms, chimes).
- `game/src/input.js` — mouse, keyboard and tool handling.
- `game/src/ui.js` — title screen, toolbar, top bar, result and pause overlays.
- `game/src/shots.js` — staged screenshot scenes, built with the game's own code.
- `game/src/config.js`, `game/src/rng.js` — shared constants and a seeded RNG.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game (1280×720).

All idea, art, sounds and names are original. No library is vendored; the engine is hand-written.
