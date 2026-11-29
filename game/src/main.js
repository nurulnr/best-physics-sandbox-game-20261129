// TUMBLEWORKS — the game object: owns the engine, the parts list, the
// challenge run, particles, TNT fuses and the fixed-step loop. The title
// screen shows first; Space or the Start button begins play.

import { Engine, makeBox } from './physics.js';
import { PALETTE, WORLD } from './config.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Ui } from './ui.js';
import { ChallengeRun, GAP } from './levels.js';
import { explode } from './parts.js';
import { stageShot } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new Engine();
    this.renderer = new Renderer(canvas);
    this.sound = new SoundBank();
    this.parts = [];
    this.particles = [];
    this.fuses = [];
    this.state = 'title'; // title | playing | paused
    this.challenge = new ChallengeRun('tower');
    this.spent = 0;
    this.muted = false;
    this.time = 0;
    this.engine.onImpact = (s, x, y) => {
      this.sound.thud(s);
      this.burst(x, y, Math.round(2 + s * 6), '#ffffff');
    };
    this.engine.onJointBreak = () => {
      this.sound.snap();
    };
    // Input first: the UI's toolbar refresh reads the selected tool.
    this.input = new Input(this, canvas);
    this.ui = new Ui(this);
    this._buildArena();
    this.challenge.start(this);
    this.ui.setScore('Score 0 · Parts 0');
  }

  _buildArena() {
    // Floor, side walls and (for Bridge Run) the two cliffs with the gap.
    const gy = WORLD.groundY;
    const floor = makeBox(WORLD.width / 2, gy + 40, WORLD.width + 200, 80, 0, {
      static: true, color: PALETTE.groundFill, label: 'ground',
    });
    const leftWall = makeBox(-30, WORLD.height / 2, 60, WORLD.height * 2, 0, {
      static: true, color: PALETTE.groundFill, label: 'wall',
    });
    const rightWall = makeBox(WORLD.width + 30, WORLD.height / 2, 60, WORLD.height * 2, 0, {
      static: true, color: PALETTE.groundFill, label: 'wall',
    });
    this.engine.add(floor);
    this.engine.add(leftWall);
    this.engine.add(rightWall);
    // Bridge gap: the floor is one body, so the gap is drawn water and the
    // cart falls in unless the player's bridge holds it. The water is visual;
    // a body that drops below the gap floor line is scored as fallen.
    this.arena = { floor, leftWall, rightWall };
  }

  startGame() {
    this.sound.ensure();
    this.state = 'playing';
    this.ui.hideTitle();
    this.ui.hideResult();
    this.ui.showPaused(false);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.ui.showPaused(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.ui.showPaused(false);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.setMuted(this.muted);
    this.ui.setSoundLabel(this.muted);
  }

  pickChallenge(id) {
    this.challenge = new ChallengeRun(id);
    this.clearParts();
    this.challenge.start(this);
    this.ui.refreshChallenges();
    this.ui.setScore('Score 0 · Parts 0');
    this.ui.hideResult();
  }

  runChallenge() {
    if (this.state === 'title') this.startGame();
    if (this.challenge.phase === 'build') {
      this.challenge.beginRun(this);
      this.sound.click();
    }
  }

  restart() {
    this.challenge = new ChallengeRun(this.challenge.id);
    this.clearParts();
    this.challenge.start(this);
    this.ui.hideResult();
    this.ui.showPaused(false);
    if (this.state === 'paused') this.state = 'playing';
    this.ui.setScore('Score 0 · Parts 0');
  }

  clearParts() {
    for (const part of this.parts) {
      for (const b of part.bodies) this.engine.remove(b);
    }
    this.parts = [];
    this.fuses = [];
    this.particles = [];
    // The bridge pillar is an engine body, not a part: take it down too,
    // whichever challenge put it up (pickChallenge and restart swap the
    // challenge object before they clear, so the old run cannot do it).
    for (const b of this.engine.bodies) {
      if (b.label === 'pillar') this.engine.remove(b);
    }
    this.challenge.reset();
  }

  eraseBody(body) {
    for (const part of this.parts) {
      const idx = part.bodies.indexOf(body);
      if (idx !== -1) {
        for (const b of part.bodies) this.engine.remove(b);
        this.parts.splice(this.parts.indexOf(part), 1);
        this.sound.click();
        return;
      }
    }
  }

  spend(cost) {
    this.spent += cost;
  }

  armFuse(part) {
    this.fuses.push({ part, left: part.fuse });
  }

  onChallengeEnd(won) {
    if (won) this.sound.chime();
    const c = this.challenge;
    const unit = c.id === 'wreck' ? '%' : ' cm';
    this.ui.showResult(
      won ? '🏆 Challenge complete!' : '⏱ Time up!',
      `${c.message} Parts used: ${this.parts.length}.`,
    );
    this.ui.setScore(`Score ${c.score}${unit} · Best ${c.best}${unit} · Parts ${this.parts.length}`);
  }

  burst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 60,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        size: 2 + Math.random() * 4,
        color: color ?? '#ffd166',
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  _updateFuses(dt) {
    for (const fuse of this.fuses) {
      fuse.left -= dt;
      if (fuse.left <= 0 && !fuse.done) {
        fuse.done = true;
        const b = fuse.part.bodies[0];
        if (b && !b.dead) {
          const x = b.x;
          const y = b.y;
          this.engine.remove(b);
          this.sound.boom();
          explode(this.engine, x, y, 190, 620, (ex, ey, r) => {
            this.burst(ex, ey, 46, '#ff9f1c');
            this.burst(ex, ey, 24, '#e4572e');
            this.burst(ex, ey, 16, '#6c757d');
          });
        }
      } else if (fuse.left < 0.5 && Math.random() < 0.3) {
        this.sound.fuse();
      }
    }
    this.fuses = this.fuses.filter((f) => !f.done);
  }

  _updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  _step(dt) {
    this.input.applyGrab(dt);
    this.engine.step(dt);
    this._updateFuses(dt);
    this._updateParticles(dt);
    this.challenge.update(this, dt);
    const c = this.challenge;
    const unit = c.id === 'wreck' ? '%' : ' cm';
    const phase = c.phase === 'build' ? 'Build' : c.phase === 'running' ? `Running ${c.timer.toFixed(1)}s` : 'Done';
    this.ui.setScore(`Score ${c.score}${unit} · ${phase} · Parts ${this.parts.length}`);
    if (c.message) this.ui.setStatus(c.message);
  }

  frame(now) {
    if (this.state === 'playing') {
      this._acc = (this._acc ?? 0) + Math.min(0.05, (now - (this._last ?? now)) / 1000);
      while (this._acc >= WORLD.step) {
        this._step(WORLD.step);
        this._acc -= WORLD.step;
      }
    }
    this._last = now;
    this.time += 1 / 60;
    this.renderer.draw(this, this.time);
  }
}

// --- boot -----------------------------------------------------------------

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Staged screenshot mode: build a fixed scene from the seed, run the
  // simulation forward, then signal the screenshot script it may capture.
  game.state = 'playing';
  game.ui.hideTitle();
  stageShot(game, shot, Number(params.get('seed') ?? 7));
  // No animation loop in shot mode: paint the staged frame once, then tell
  // the screenshot script the canvas is ready to capture.
  game.renderer.draw(game, game.time);
  window.__shotReady = true;
} else {
  const loop = (now) => {
    game.frame(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
