// TUMBLEWORKS — staged screenshot scenes. Each shot builds a fixed scene
// with the game's own spawn functions, steps the simulation forward a fixed
// number of ticks, and leaves a readable frame: built parts in motion, a
// collapse or flight, the toolbar, and a visible result. Deterministic from
// the seed, so the same shot retaken is the same picture.

import { PALETTE, WORLD } from './config.js';
import { spawnBall, spawnBeam, spawnCrate, spawnRope, spawnTnt, spawnWheel } from './parts.js';
import { makeBox } from './physics.js';
import { makeRng } from './rng.js';

function stepMany(game, ticks) {
  for (let i = 0; i < ticks; i++) game._step(WORLD.step);
}

// A crate pyramid with a beam roof and two slanted beams, centred on cx.
// Every piece rests on something, so it stands on its own: the tower the
// cover and the result shot show off.
function buildPyramidTower(game, cx) {
  const gy = WORLD.groundY;
  const parts = [];
  for (const x of [cx - 50, cx, cx + 50]) parts.push(spawnCrate(game.engine, x, gy - 22));
  for (const x of [cx - 25, cx + 25]) parts.push(spawnCrate(game.engine, x, gy - 68));
  parts.push(spawnCrate(game.engine, cx, gy - 114));
  const roof = spawnBeam(game.engine, cx - 80, gy - 142, cx + 80, gy - 142);
  if (roof) parts.push(roof);
  const left = spawnBeam(game.engine, cx - 80, gy, cx, gy - 142);
  if (left) parts.push(left);
  const right = spawnBeam(game.engine, cx + 80, gy, cx, gy - 142);
  if (right) parts.push(right);
  parts.push(spawnCrate(game.engine, cx, gy - 172));
  return parts;
}

function scoreLine(game, score, phase) {
  return `Score ${score} · ${phase} · Parts ${game.parts.length}`;
}

export function stageShot(game, shot, seed) {
  const rng = makeRng(seed || 7);
  const gy = WORLD.groundY;
  game.ui.hideTitle();
  game.ui.hideResult();
  if (shot === 'cover') {
    // Tower Trial mid-build: a tall pyramid tower standing on the left,
    // balls mid-air and a wheel on the right, toolbar along the bottom.
    game.pickChallenge('tower');
    const parts = buildPyramidTower(game, 330);
    parts.push(spawnBall(game.engine, 700, gy - 320, 24));
    parts.push(spawnBall(game.engine, 950, gy - 260, 30));
    parts.push(spawnWheel(game.engine, 1080, gy - 60));
    game.parts.push(...parts);
    stepMany(game, 35);
    game.ui.setScore(scoreLine(game, '34 cm', 'Build'));
    game.ui.setStatus('Tower Trial — Build above the gold line, then press Quake!');
  } else if (shot === 'collapse') {
    // Bridge Run mid-collapse: a ramp bridge over the stone pillar, the
    // cart over the gap mid-flight, TNT blowing on the far cliff.
    game.pickChallenge('bridge');
    const parts = [];
    // A ramp bridge that actually rests on things: each beam sits mostly
    // on the cliff or the pillar, overlapping the next, so the chain holds
    // under the cart until the TNT goes off. The first beam's low end is
    // buried in the cliff, so the cart rolls onto it with no lip to climb.
    const spans = [
      [350, 670, 480, 632],
      [470, 630, 600, 622],
      [590, 620, 700, 620],
      [690, 622, 800, 630],
      [790, 632, 920, 646],
    ];
    for (const [x1, y1, x2, y2] of spans) {
      const b = spawnBeam(game.engine, x1, y1, x2, y2);
      if (b) parts.push(b);
    }
    const tnt = spawnTnt(game.engine, 900, gy - 60);
    if (tnt) {
      parts.push(tnt);
      // Short fuse so it blows just before the capture: blast and sparks
      // are still in the frame.
      tnt.fuse = 0.35;
      game.armFuse(tnt);
    }
    parts.push(spawnBall(game.engine, 700, gy - 260, 30));
    parts.push(spawnWheel(game.engine, 300, gy - 100));
    game.parts.push(...parts);
    game.challenge.beginRun(game);
    // Put the cart on the bridge, already rolling and tipping: move the
    // whole cart (body and both wheels) together so its pins stay square.
    if (game.challenge.cart) {
      const cart = game.challenge.cart;
      for (const b of cart.bodies) {
        b.x += 270;
        b.y -= 44;
        b.vx = 200;
      }
      cart.bodies[0].angle = 0.35;
    }
    stepMany(game, 35);
    game.ui.setScore(scoreLine(game, '31 cm', 'Running 0.6s'));
    game.ui.setStatus('Bridge Run — the cart is crossing… hold together!');
  } else if (shot === 'wreck') {
    // Wreck Yard: the castle half-down, a wrecking ball on a rope swinging
    // in from a crane arm, crates tumbling. (pickChallenge already built
    // the castle; this scene only adds the wrecking gear.)
    game.pickChallenge('wreck');
    const crane = makeBox(300, 110, 170, 14, 0, {
      static: true, color: PALETTE.metal, label: 'crane',
    });
    game.engine.add(crane);
    game.parts.push({ kind: 'crane', bodies: [crane], homeX: 300, homeY: 110 });
    const rope = spawnRope(game.engine, 300, 118, 480, 300);
    if (rope) game.parts.push(rope);
    const ball = spawnBall(game.engine, 480, 300, 34);
    if (ball) {
      game.parts.push(ball);
      // Hang the ball from the rope's last link so it swings as one.
      const lastLink = rope ? rope.bodies[rope.bodies.length - 1] : null;
      if (lastLink) game.engine.pin(ball.bodies[0], lastLink, 0, 0, 0, 0, Infinity);
      ball.bodies[0].vx = 320;
    }
    game.parts.push(spawnBall(game.engine, 820, gy - 300, 26));
    game.parts.push(spawnCrate(game.engine, 900, gy - 120));
    stepMany(game, 45);
    game.ui.setScore(scoreLine(game, '46%', 'Build'));
    game.ui.setStatus('Wreck Yard — Knock the castle flat with balls and TNT. 80% down wins.');
  } else if (shot === 'result') {
    // The result panel over a finished Tower Trial: the pyramid tower still
    // stands to the left of the panel and the score is on screen.
    game.pickChallenge('tower');
    const parts = buildPyramidTower(game, 330);
    parts.push(spawnBall(game.engine, 950, gy - 120, 26));
    parts.push(spawnWheel(game.engine, 1080, gy - 60));
    game.parts.push(...parts);
    stepMany(game, 35);
    game.challenge.score = 41;
    game.challenge.best = 41;
    game.challenge.message = 'Done! 41 cm tall — best 41 cm tall.';
    game.ui.showResult('🏆 Challenge complete!', `Done! 41 cm tall — best 41 cm tall. Parts used: ${game.parts.length}.`);
    game.ui.setScore(scoreLine(game, '41 cm', 'Done'));
    game.ui.setStatus('Done! 41 cm tall — best 41 cm tall.');
  }
  void rng;
}
