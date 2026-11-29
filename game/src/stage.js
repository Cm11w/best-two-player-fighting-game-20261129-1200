// Ember Clash — the stage: a sunset cliff arena with parallax layers.
// One clear job: draw everything behind the fighters — sky, sun, mountains,
// torches, crowd and floor — from code, with no image files.
import { FLOOR_Y, VIEW } from './config.js';

export class Stage {
  constructor() {
    // Fixed crowd silhouettes and torch positions, so the arena looks the
    // same every match (no random pop-in between rounds).
    this.crowd = [];
    let seed = 12345;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 46; i += 1) {
      this.crowd.push({ x: 30 + rand() * 1220, bob: rand() * Math.PI * 2, h: 26 + rand() * 22, arm: rand() > 0.6 });
    }
    this.torches = [150, 420, 860, 1130];
    this.flameT = 0;
  }

  step() {
    this.flameT += 1;
  }

  draw(ctx) {
    const { width, height } = VIEW;
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#1d1038');
    sky.addColorStop(0.45, '#7a2d5e');
    sky.addColorStop(0.75, '#e2603c');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, FLOOR_Y + 4);

    // Low sun with a halo.
    const sunX = 640;
    const sunY = 430;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
    halo.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
    halo.addColorStop(0.35, 'rgba(255, 150, 80, 0.35)');
    halo.addColorStop(1, 'rgba(255, 150, 80, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
    ctx.fill();

    // Far mountains, then nearer cliffs, in silhouette.
    ctx.fillStyle = '#4a2350';
    this.ridge(ctx, 0, 470, 150, 90);
    ctx.fillStyle = '#33173e';
    this.ridge(ctx, 0, 520, 110, 70);
    ctx.fillStyle = '#241028';
    this.ridge(ctx, 0, 565, 90, 55);

    // Crowd shelf behind the floor.
    ctx.fillStyle = '#160a20';
    ctx.fillRect(0, 560, width, 62);
    ctx.fillStyle = '#2c1440';
    ctx.fillRect(0, 560, width, 6);
    for (const c of this.crowd) {
      const bob = Math.sin(this.flameT / 26 + c.bob) * 2.5;
      ctx.fillStyle = '#0e0616';
      ctx.beginPath();
      ctx.arc(c.x, 556 - c.h + bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(c.x - 11, 556 - c.h + 8 + bob, 22, c.h);
      if (c.arm) {
        ctx.fillRect(c.x + 8, 556 - c.h - 6 + bob, 5, 18);
      }
    }

    // Stone floor with perspective slabs.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, height);
    floor.addColorStop(0, '#5d4a6e');
    floor.addColorStop(0.12, '#4a3a58');
    floor.addColorStop(1, '#241a2e');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, width, height - FLOOR_Y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const x = 90 + i * 140;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y);
      ctx.lineTo(x - 60 + i * 14, height);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y + 34);
    ctx.lineTo(width, FLOOR_Y + 34);
    ctx.stroke();

    // Centre emblem burned into the floor.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, FLOOR_Y + 52, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(640, FLOOR_Y + 14);
    ctx.lineTo(640, FLOOR_Y + 90);
    ctx.moveTo(602, FLOOR_Y + 52);
    ctx.lineTo(678, FLOOR_Y + 52);
    ctx.stroke();
    ctx.restore();

    // Torches with flickering flames.
    for (const x of this.torches) {
      const flick = Math.sin(this.flameT / 7 + x) * 3;
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(x - 4, FLOOR_Y - 52, 8, 52);
      const flame = ctx.createRadialGradient(x, FLOOR_Y - 64 + flick, 2, x, FLOOR_Y - 64 + flick, 26);
      flame.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.6)');
      flame.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(x, FLOOR_Y - 64 + flick, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.ellipse(x, FLOOR_Y - 62 + flick, 6, 11 + flick * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ridge(ctx, x0, baseY, step, amp) {
    ctx.beginPath();
    ctx.moveTo(0, baseY + 40);
    let x = x0;
    let up = true;
    while (x < VIEW.width + step) {
      ctx.lineTo(x, baseY - (up ? amp : amp * 0.45));
      x += step;
      up = !up;
    }
    ctx.lineTo(VIEW.width, baseY + 40);
    ctx.closePath();
    ctx.fill();
  }
}
