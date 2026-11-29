// TUMBLEWORKS — the three challenges: what counts as a result, and how the
// score is read off the world. Each challenge keeps its own timer and best
// score; the game object owns the live run.

import { WORLD } from './config.js';
import { buildCastle, buildTowerSeed, spawnCart } from './parts.js';
import { makeBox } from './physics.js';

export const GAP = { left: 430, right: 850, top: WORLD.groundY };

// The stone pillar in the middle of the gap: Bridge Run's one support.
// Its top sits above the cliffs, so a bridge ramps up to it and down again.
// Kept low (28px above the cliffs) so the cart's motor can climb the ramp.
export const PILLAR = { x: 640, top: 620, halfW: 35, bottom: WORLD.height };

export class ChallengeRun {
  constructor(id) {
    this.id = id;
    this.phase = 'build'; // build | running | done
    this.timer = 0;
    this.score = 0;
    this.best = 0;
    this.message = '';
    this.cart = null;
    this.castleParts = [];
    this.towerMark = 0;
  }

  start(game) {
    this.phase = 'build';
    this.timer = 0;
    this.score = 0;
    this.message = '';
    this.cart = null;
    this.castleParts = [];
    if (this.id === 'tower') {
      this.castleParts = buildTowerSeed(game.engine);
      game.parts.push(...this.castleParts);
      this.message = 'Build above the gold line, then press Quake!';
    } else if (this.id === 'wreck') {
      this.castleParts = buildCastle(game.engine, 640, WORLD.groundY);
      game.parts.push(...this.castleParts);
      this.message = 'Knock the castle flat — 80% down wins.';
    } else if (this.id === 'bridge') {
      // The stone pillar stands in the middle of the gap for this
      // challenge only: the bridge ramps up to it and down again.
      this.pillar = makeBox(PILLAR.x, (PILLAR.top + PILLAR.bottom) / 2, PILLAR.halfW * 2, PILLAR.bottom - PILLAR.top, 0, {
        static: true, color: '#8d99ae', label: 'pillar',
      });
      game.engine.add(this.pillar);
      this.message = 'Bridge the gap — use the stone pillar — then press Roll Cart!';
    }
  }

  beginRun(game) {
    if (this.phase !== 'build') return;
    this.phase = 'running';
    this.timer = 0;
    if (this.id === 'bridge') {
      // Start well left of the bridge's first beam: the cart needs a clear
      // run-up on the flat cliff, not a spawn overlapping the first plank.
      this.cart = spawnCart(game.engine, 260, WORLD.groundY - 16);
      game.parts.push(this.cart);
      this.cart.driving = true;
    }
    if (this.id === 'tower') {
      this.message = 'Quake! Hold the tower for 10 seconds…';
    }
  }

  update(game, dt) {
    if (this.phase !== 'running') return;
    this.timer += dt;
    if (this.id === 'tower') {
      // Height of the highest surviving player part above the ground.
      let top = WORLD.groundY;
      for (const p of game.parts) {
        for (const b of p.bodies) {
          if (!b.dead && b.y < top) top = b.y;
        }
      }
      const height = Math.max(0, Math.round((WORLD.groundY - top) / 10));
      this.score = height;
      this.towerMark = Math.max(this.towerMark, height);
      // The quake: a sideways shove that grows as the run goes on.
      const shake = Math.sin(this.timer * 7) * 26 * Math.min(1, this.timer / 4);
      for (const b of game.engine.bodies) {
        if (!b.dead && !b.isStatic) b.vx += shake * dt * 2.2;
      }
      if (this.timer >= 10) this.finish(game, true);
    } else if (this.id === 'bridge') {
      if (this.cart) {
        for (const w of this.cart.wheels) {
          if (!w.dead) w.angVel += 70 * dt;
        }
        const cartBody = this.cart.bodies[0];
        this.score = Math.max(0, Math.round((cartBody.x - 260) / 10));
        if (cartBody.x > 1080) this.finish(game, true);
        if (cartBody.y > WORLD.groundY + 40 || this.timer > 20) this.finish(game, false);
      }
    } else if (this.id === 'wreck') {
      let moved = 0;
      let total = 0;
      for (const p of this.castleParts) {
        for (const b of p.bodies) {
          total++;
          if (b.dead) moved++;
          else if (Math.hypot(b.x - p.homeX, b.y - p.homeY) > 70 || Math.abs(b.angle) > 0.9) moved++;
        }
      }
      this.score = total ? Math.round((moved / total) * 100) : 0;
      if (this.score >= 80) this.finish(game, true);
      else if (this.timer > 25) this.finish(game, false);
    }
  }

  finish(game, won) {
    if (this.phase === 'done') return;
    this.phase = 'done';
    if (this.id === 'tower') this.score = this.towerMark;
    this.best = Math.max(this.best, this.score);
    const unit = this.id === 'wreck' ? '%' : this.id === 'tower' ? ' cm tall' : ' cm rolled';
    this.message = won
      ? `Done! ${this.score}${unit} — best ${this.best}${unit}.`
      : `Time! ${this.score}${unit} — best ${this.best}${unit}. Try again!`;
    game.onChallengeEnd(won);
  }

  reset() {
    this.phase = 'build';
    this.timer = 0;
    this.score = 0;
    this.message = '';
    this.cart = null;
    this.castleParts = [];
    this.towerMark = 0;
    this.pillar = null;
  }
}
