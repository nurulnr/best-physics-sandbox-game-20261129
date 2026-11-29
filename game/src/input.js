// TUMBLEWORKS — mouse and keyboard: tool selection, drag-to-build, grab
// with a spring, wheel-spin on scroll, and the keyboard shortcuts.

import { TOOLS } from './config.js';
import { spawnBall, spawnBeam, spawnCrate, spawnRope, spawnTnt, spawnWheel, nearestBody } from './parts.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.tool = 'beam';
    this.drag = null; // { tool, start, current, body, joint }
    this.mouse = { x: 0, y: 0, down: false };
    this.grabbed = null;
    this._bind(canvas);
  }

  setTool(id) {
    this.tool = id;
    this.game.ui.refreshToolbar();
    this.game.sound.click();
  }

  _pos(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  _bind(canvas) {
    canvas.addEventListener('mousedown', (e) => this._down(e));
    canvas.addEventListener('mousemove', (e) => this._move(e));
    window.addEventListener('mouseup', () => this._up());
    canvas.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this._key(e));
  }

  _down(event) {
    const game = this.game;
    if (game.state !== 'playing') return;
    game.sound.ensure();
    const p = this._pos(event);
    this.mouse = { x: p.x, y: p.y, down: true };
    const tool = this.tool;
    if (tool === 'grab') {
      const body = nearestBody(game.engine, p.x, p.y, 60, null);
      if (body) {
        this.grabbed = body;
        this.drag = { tool, start: p, current: p, body };
      }
      return;
    }
    if (tool === 'beam' || tool === 'rope') {
      this.drag = { tool, start: p, current: p };
      return;
    }
    if (tool === 'ball' || tool === 'wheel' || tool === 'crate' || tool === 'tnt') {
      this._spawnAt(tool, p.x, p.y);
      return;
    }
    if (tool === 'erase') {
      const body = nearestBody(game.engine, p.x, p.y, 50, null);
      if (body) game.eraseBody(body);
    }
  }

  _move(event) {
    const p = this._pos(event);
    this.mouse = { x: p.x, y: p.y, down: this.mouse.down };
    if (this.drag) this.drag.current = p;
  }

  _up() {
    const game = this.game;
    this.mouse.down = false;
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    this.grabbed = null;
    if (game.state !== 'playing') return;
    if (drag.tool === 'beam' && drag.start) {
      const part = spawnBeam(game.engine, drag.start.x, drag.start.y, drag.current.x, drag.current.y);
      if (part) {
        game.parts.push(part);
        game.sound.click();
        game.spend(1);
      }
    } else if (drag.tool === 'rope' && drag.start) {
      const part = spawnRope(game.engine, drag.start.x, drag.start.y, drag.current.x, drag.current.y);
      if (part) {
        game.parts.push(part);
        game.sound.click();
        game.spend(1);
      }
    }
  }

  _wheel(event) {
    if (!this.grabbed || this.game.state !== 'playing') return;
    event.preventDefault();
    this.grabbed.angVel += (event.deltaY > 0 ? 1 : -1) * 2.4;
  }

  _spawnAt(tool, x, y) {
    const game = this.game;
    let part = null;
    if (tool === 'ball') part = spawnBall(game.engine, x, y, 26);
    else if (tool === 'wheel') part = spawnWheel(game.engine, x, y);
    else if (tool === 'crate') part = spawnCrate(game.engine, x, y);
    else if (tool === 'tnt') part = spawnTnt(game.engine, x, y);
    if (!part) return;
    game.parts.push(part);
    game.sound.click();
    game.spend(tool === 'tnt' ? 3 : 2);
    if (tool === 'tnt') game.armFuse(part);
  }

  _key(event) {
    const game = this.game;
    if (event.repeat) return;
    const tool = TOOLS.find((t) => t.key === event.code.replace('Digit', ''));
    if (tool && game.state === 'playing') {
      this.setTool(tool.id);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      if (game.state === 'title') game.startGame();
      else game.togglePause();
    } else if (event.code === 'KeyR') {
      game.restart();
    } else if (event.code === 'KeyM') {
      game.toggleMute();
    } else if (event.code === 'KeyC') {
      game.clearParts();
    } else if (event.code === 'Escape') {
      if (game.state === 'playing' || game.state === 'paused') game.togglePause();
    }
  }

  // Called every physics step while a body is grabbed: a soft spring pulls
  // it toward the mouse without freezing the rest of the simulation.
  applyGrab(dt) {
    if (!this.grabbed || this.grabbed.dead || !this.mouse.down) return;
    const b = this.grabbed;
    const dx = this.mouse.x - b.x;
    const dy = this.mouse.y - b.y;
    b.vx += dx * 22 * dt;
    b.vy += dy * 22 * dt;
    b.vx *= 0.92;
    b.vy *= 0.92;
  }
}
