// TUMBLEWORKS — canvas drawing: sky, hills, ground, parts, ropes, particles
// and the challenge guides (gold tower line, bridge gap, flag). All art is
// drawn code, no image files.

import { PALETTE, WORLD } from './config.js';
import { GAP, PILLAR } from './levels.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: (i * 230 + 60) % WORLD.width,
        y: 40 + (i * 37) % 120,
        s: 0.7 + (i % 3) * 0.25,
        speed: 6 + i * 2,
      });
    }
  }

  draw(game, time) {
    const ctx = this.ctx;
    const W = WORLD.width;
    const H = WORLD.height;
    this._drawSky(ctx, W, H, time);
    this._drawGround(ctx, W, H);
    this._drawGuides(ctx, game);
    this._drawParts(ctx, game);
    this._drawParticles(ctx, game);
    this._drawDragPreview(ctx, game);
  }

  _drawSky(ctx, W, H, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun with a soft halo.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of this.clouds) {
      const x = (c.x + time * c.speed) % (W + 160) - 80;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 30 * c.s, c.y + 6, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rolling hills behind the play field.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 640, 545);
    ctx.quadraticCurveTo(960, 610, 1280, 520);
    ctx.lineTo(1280, 648);
    ctx.lineTo(0, 648);
    ctx.closePath();
    ctx.fill();
  }

  _drawGround(ctx, W, H) {
    const gy = WORLD.groundY;
    ctx.fillStyle = PALETTE.groundFill;
    ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, gy, W, 10);
    ctx.strokeStyle = PALETTE.groundLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gy + 10);
    ctx.lineTo(W, gy + 10);
    ctx.stroke();
    // Grass tufts along the top edge.
    ctx.strokeStyle = '#5d8a4a';
    ctx.lineWidth = 2;
    for (let x = 14; x < W; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + 4, gy - 9);
      ctx.moveTo(x + 8, gy);
      ctx.lineTo(x + 10, gy - 7);
      ctx.stroke();
    }
  }

  _drawGuides(ctx, game) {
    const gy = WORLD.groundY;
    const challenge = game.challenge.id;
    if (challenge === 'tower') {
      // Gold height line the tower must clear.
      ctx.strokeStyle = PALETTE.goalLine;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(420, gy - 200);
      ctx.lineTo(860, gy - 200);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7a5b00';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('TOWER LINE — build above this', 430, gy - 210);
    }
    if (challenge === 'bridge') {
      // The gap: no ground between the two cliffs, except the stone pillar.
      ctx.fillStyle = '#3f6d8e';
      ctx.fillRect(GAP.left, gy, PILLAR.x - PILLAR.halfW - GAP.left, WORLD.height - gy);
      ctx.fillRect(PILLAR.x + PILLAR.halfW, gy, GAP.right - (PILLAR.x + PILLAR.halfW), WORLD.height - gy);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let y = gy + 14; y < WORLD.height; y += 22) {
        ctx.fillRect(GAP.left + 20, y, PILLAR.x - PILLAR.halfW - GAP.left - 40, 3);
        ctx.fillRect(PILLAR.x + PILLAR.halfW + 20, y, GAP.right - (PILLAR.x + PILLAR.halfW) - 40, 3);
      }
      ctx.fillStyle = '#22303c';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('THE GAP — use the stone pillar!', GAP.left + 60, gy + 52);
      // The stone pillar, drawn over the water.
      ctx.fillStyle = '#8d99ae';
      ctx.fillRect(PILLAR.x - PILLAR.halfW, PILLAR.top, PILLAR.halfW * 2, WORLD.height - PILLAR.top);
      ctx.fillStyle = '#6c7a90';
      ctx.fillRect(PILLAR.x - PILLAR.halfW - 4, PILLAR.top - 8, PILLAR.halfW * 2 + 8, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      for (let y = PILLAR.top + 22; y < WORLD.height - 10; y += 26) {
        ctx.beginPath();
        ctx.moveTo(PILLAR.x - PILLAR.halfW, y);
        ctx.lineTo(PILLAR.x + PILLAR.halfW, y);
        ctx.stroke();
      }
      // Finish flag on the far side.
      const fx = 1100;
      ctx.strokeStyle = '#22303c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx, gy);
      ctx.lineTo(fx, gy - 110);
      ctx.stroke();
      ctx.fillStyle = PALETTE.flag;
      ctx.beginPath();
      ctx.moveTo(fx, gy - 110);
      ctx.lineTo(fx + 54, gy - 94);
      ctx.lineTo(fx, gy - 78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22303c';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('FLAG', fx - 6, gy - 118);
    }
    if (challenge === 'wreck') {
      ctx.fillStyle = '#22303c';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('CASTLE — knock 80% of it flat!', 520, 120);
    }
  }

  _drawParts(ctx, game) {
    for (const part of game.parts) {
      for (const b of part.bodies) {
        if (b.dead) continue;
        if (b.kind === 'circle') this._drawCircle(ctx, b);
        else this._drawBox(ctx, b);
      }
    }
    // Ropes are joints between tiny nodes: draw them as lines.
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    for (const j of game.engine.joints) {
      if (j.broken) continue;
      const a = j.a;
      const b = j.b;
      if (a.label === 'rope' || b.label === 'rope') {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    // TNT fuses spark while they burn.
    for (const part of game.parts) {
      if (part.kind !== 'tnt') continue;
      const b = part.bodies[0];
      if (!b || b.dead || part.fuse <= 0) continue;
      const flick = Math.random() * 6;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y - b.h / 2 - 4, 3 + flick * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCircle(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A spoke so spin is visible.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.radius * 0.8, 0);
    ctx.stroke();
    if (b.label === 'wheel') {
      ctx.fillStyle = PALETTE.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBox(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = b.color;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.label === 'beam') {
      // Wood grain lines and darker ends.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, -b.h / 4);
      ctx.lineTo(b.w / 2 - 6, -b.h / 4);
      ctx.moveTo(-b.w / 2 + 6, b.h / 4);
      ctx.lineTo(b.w / 2 - 6, b.h / 4);
      ctx.stroke();
      ctx.fillStyle = PALETTE.woodEnd;
      ctx.fillRect(-b.w / 2, -b.h / 2, 6, b.h);
      ctx.fillRect(b.w / 2 - 6, -b.h / 2, 6, b.h);
    }
    if (b.label === 'crate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2);
      ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2);
      ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
    }
    if (b.label === 'tnt') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    if (b.label === 'cart') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CART', 0, 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
  }

  _drawParticles(ctx, game) {
    for (const p of game.particles) {
      const fade = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * fade + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawDragPreview(ctx, game) {
    const drag = game.input.drag;
    if (!drag || !drag.start) return;
    if (drag.tool === 'beam') {
      ctx.strokeStyle = 'rgba(34, 48, 60, 0.8)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(drag.start.x, drag.start.y);
      ctx.lineTo(drag.current.x, drag.current.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drag.start.x, drag.start.y);
      ctx.lineTo(drag.current.x, drag.current.y);
      ctx.stroke();
    }
    if (drag.tool === 'rope') {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(drag.start.x, drag.start.y);
      ctx.lineTo(drag.current.x, drag.current.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
