// Ember Clash — drawing: fighters, health bars, meters, banners, particles.
// One clear job: everything the player sees, drawn on the canvas from the
// match state. No images: every sprite is vector art drawn here.
import { FLOOR_Y, MAX_HP, MAX_METER, MOVES, VIEW } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
  }

  /** Draw one fighter as vector art, posed by its state. */
  drawFighter(f, time) {
    const ctx = this.ctx;
    const def = f.def;
    const dir = f.facing;
    const crouch = f.state === 'crouch' || (f.state === 'block' && f.lowBlock);
    const squash = crouch ? 0.72 : 1;
    const h = f.height * squash;
    const bob = f.state === 'idle' ? Math.sin(time / 24 + f.index * 2) * 2 : 0;
    const x = f.x;
    const feetY = f.y + bob * (f.onGround ? 1 : 0);
    const topY = feetY - h;

    ctx.save();
    ctx.translate(x, feetY);
    ctx.scale(dir, 1);

    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 42, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const lean = f.state === 'hit' ? -0.22 : f.state === 'walk' ? 0.08 : f.state === 'attack' ? 0.14 : 0;
    ctx.rotate(lean);

    if (f.state === 'ko') {
      this.drawDown(ctx, def, h);
      ctx.restore();
      return;
    }

    // Legs.
    const legSwing = f.state === 'walk' ? Math.sin(f.walkBob / 5) * 12 : 0;
    ctx.fillStyle = def.dark;
    ctx.fillRect(-16 + legSwing, -52 * squash, 13, 52 * squash);
    ctx.fillRect(3 - legSwing, -52 * squash, 13, 52 * squash);
    // Boots.
    ctx.fillStyle = '#1c1024';
    ctx.fillRect(-18 + legSwing, -8, 17, 8);
    ctx.fillRect(1 - legSwing, -8, 17, 8);

    // Torso.
    const torsoGrad = ctx.createLinearGradient(0, -h, 0, -50 * squash);
    torsoGrad.addColorStop(0, def.primary);
    torsoGrad.addColorStop(1, def.dark);
    ctx.fillStyle = torsoGrad;
    const wide = def.build === 'bulky' ? 56 : 46;
    ctx.beginPath();
    ctx.moveTo(-wide / 2, -52 * squash);
    ctx.lineTo(-wide / 2 + 4, -h + 26);
    ctx.lineTo(wide / 2 - 4, -h + 26);
    ctx.lineTo(wide / 2, -52 * squash);
    ctx.closePath();
    ctx.fill();
    // Belt and chest mark.
    ctx.fillStyle = def.accent;
    ctx.fillRect(-wide / 2, -60 * squash, wide, 6);
    ctx.fillStyle = def.secondary;
    ctx.beginPath();
    ctx.moveTo(0, -h + 40);
    ctx.lineTo(8, -h + 52);
    ctx.lineTo(0, -h + 64);
    ctx.lineTo(-8, -h + 52);
    ctx.closePath();
    ctx.fill();

    // Head.
    const headY = -h + 12;
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(4, headY, 15, 0, Math.PI * 2);
    ctx.fill();
    // Headband / crest — the silhouette that tells the fighters apart.
    ctx.fillStyle = def.primary;
    if (def.build === 'lean') {
      ctx.beginPath();
      ctx.moveTo(-8, headY - 8);
      ctx.lineTo(2, headY - 34);
      ctx.lineTo(14, headY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-11, headY - 12, 30, 5);
    } else {
      ctx.beginPath();
      ctx.arc(4, headY - 4, 16, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = def.secondary;
      ctx.beginPath();
      ctx.arc(-6, headY - 14, 5, 0, Math.PI * 2);
      ctx.arc(14, headY - 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#160a20';
    ctx.fillRect(10, headY - 2, 4, 3);

    // Bulky shell pauldron for Tide.
    if (def.build === 'bulky') {
      ctx.fillStyle = def.secondary;
      ctx.beginPath();
      ctx.arc(-wide / 2 - 2, -h + 34, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-wide / 2 - 5, -h + 30, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawArms(ctx, f, def, h, squash);
    ctx.restore();
  }

  drawArms(ctx, f, def, h, squash) {
    const guardY = -h + 52;
    ctx.strokeStyle = def.primary;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    const attack = f.state === 'attack' ? MOVES[f.attack] : null;
    const active = attack && f.stateT >= attack.startup && f.stateT < attack.startup + attack.active;
    const winding = attack && f.stateT < attack.startup;

    if (f.state === 'block') {
      // Both forearms up in front of the face.
      ctx.beginPath();
      ctx.moveTo(-6, guardY + 6);
      ctx.lineTo(26, guardY - 22);
      ctx.moveTo(6, guardY + 12);
      ctx.lineTo(30, guardY - 6);
      ctx.stroke();
    } else if (f.attack === 'kick' || f.attack === 'sweep') {
      // Arms back for balance while the leg extends.
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(-22, guardY + 14);
      ctx.moveTo(0, guardY + 6);
      ctx.lineTo(-18, guardY - 10);
      ctx.stroke();
      // Extended leg.
      const reach = (MOVES[f.attack].reach * (active ? 1 : winding ? 0.45 : 0.7));
      const legY = f.attack === 'sweep' ? -26 : -72;
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(6, -52 * squash);
      ctx.lineTo(6 + reach, legY);
      ctx.stroke();
      ctx.fillStyle = '#1c1024';
      ctx.fillRect(6 + reach - 2, legY - 7, 18, 13);
    } else if (f.attack === 'jab') {
      // Snapping straight punch.
      const ext = active ? 46 : winding ? 12 : 26;
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(ext, guardY - 8);
      ctx.stroke();
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(ext + 4, guardY - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      // Rear guard stays up.
      ctx.beginPath();
      ctx.moveTo(-4, guardY + 8);
      ctx.lineTo(-16, guardY - 8);
      ctx.stroke();
    } else if (f.attack === 'special') {
      // Both palms forward, throwing the bolt.
      const ext = active ? 34 : 16;
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(ext, guardY - 14);
      ctx.moveTo(0, guardY + 8);
      ctx.lineTo(ext, guardY + 2);
      ctx.stroke();
      if (active) {
        ctx.fillStyle = def.specialColor;
        ctx.beginPath();
        ctx.arc(ext + 14, guardY - 6, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ext + 14, guardY - 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.state === 'win') {
      // Victor's raised fist.
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(14, guardY - 46);
      ctx.stroke();
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(15, guardY - 50, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, guardY + 8);
      ctx.lineTo(-18, guardY + 22);
      ctx.stroke();
    } else if (f.state === 'taunt') {
      // A beckoning wave.
      const wave = Math.sin(f.stateT / 4) * 8;
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(26, guardY - 18 + wave);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, guardY + 8);
      ctx.lineTo(-14, guardY + 20);
      ctx.stroke();
    } else {
      // Guard: one fist forward, one at the chin.
      ctx.beginPath();
      ctx.moveTo(0, guardY);
      ctx.lineTo(24, guardY - 6);
      ctx.moveTo(-2, guardY + 6);
      ctx.lineTo(12, guardY - 26);
      ctx.stroke();
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(27, guardY - 6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(13, guardY - 28, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDown(ctx, def) {
    // Lying flat on the floor, X eyes, stars circling.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-70, -16, 140, 16);
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(72, -8, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#160a20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(66, -14);
    ctx.lineTo(78, -2);
    ctx.moveTo(78, -14);
    ctx.lineTo(66, -2);
    ctx.stroke();
    ctx.fillStyle = def.primary;
    ctx.beginPath();
    ctx.moveTo(-70, -16);
    ctx.lineTo(-58, -34);
    ctx.lineTo(-46, -16);
    ctx.closePath();
    ctx.fill();
  }

  drawProjectile(ctx, p) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Top HUD: names, health bars, round pips, timer, special meters. */
  drawHud(ctx, match) {
    const { width } = VIEW;
    const [a, b] = match.fighters;
    ctx.textBaseline = 'alphabetic';
    this.healthBar(ctx, 40, 26, 500, 30, a, false);
    this.healthBar(ctx, width - 540, 26, 500, 30, b, true);
    // Round pips flank the timer, clear of the health bars and meters.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = match.wins[0] > i ? '#ffd76a' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(640 - 118 - i * 26, 104, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = match.wins[1] > i ? '#ffd76a' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(640 + 118 + i * 26, 104, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer in the middle.
    ctx.fillStyle = '#160a20';
    roundRect(ctx, width / 2 - 52, 18, 104, 52, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    roundRect(ctx, width / 2 - 52, 18, 104, 52, 8);
    ctx.stroke();
    ctx.fillStyle = match.timer <= 10 ? '#ff5a4a' : '#ffe9b0';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), width / 2, 56);
    // Round label under the timer.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`ROUND ${match.round}`, width / 2, 92);
    // Special meters sit below the names, with their own line of text.
    this.meterBar(ctx, 40, 106, 220, 12, a);
    this.meterBar(ctx, width - 260, 106, 220, 12, b);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = a.meter >= 50 ? a.def.accent : 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'left';
    ctx.fillText(`SPECIAL READY — ${a.def.specialName.toUpperCase()} (H)`, 40, 134);
    ctx.fillStyle = b.meter >= 50 ? b.def.accent : 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'right';
    ctx.fillText(`SPECIAL READY — ${b.def.specialName.toUpperCase()} (L)`, width - 40, 134);
  }

  healthBar(ctx, x, y, w, h, f, flip) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 6);
    ctx.fill();
    ctx.fillStyle = '#3a0d12';
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    const frac = Math.max(0, f.hp / MAX_HP);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, f.def.primary);
    grad.addColorStop(1, f.def.secondary);
    ctx.fillStyle = grad;
    if (flip) {
      roundRect(ctx, x + w * (1 - frac), y, w * frac, h, 4);
    } else {
      roundRect(ctx, x, y, w * frac, h, 4);
    }
    ctx.fill();
    // Ghost of damage taken this round (the bar drains visibly).
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.25;
    if (flip) roundRect(ctx, x, y, w * (1 - frac) * 0.4, h, 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`${f.def.name}  ·  ${f.hp}`, flip ? x + w : x, y + h + 26);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(f.def.fullName, flip ? x + w : x, y + h + 44);
  }

  meterBar(ctx, x, y, w, h, f) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 4);
    ctx.fill();
    const frac = f.meter / MAX_METER;
    ctx.fillStyle = f.meter >= 50 ? f.def.specialColor : 'rgba(255,255,255,0.35)';
    roundRect(ctx, x, y, w * frac, h, 3);
    ctx.fill();
    if (f.meter >= 50) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, w, h, 3);
      ctx.stroke();
    }
  }

  banner(ctx, text, sub, color) {
    const { width } = VIEW;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 4, 18, 0.55)';
    ctx.fillRect(0, 250, width, 130);
    ctx.fillStyle = color ?? '#ffe9b0';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(text, width / 2, 330);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(sub, width / 2, 366);
    }
    ctx.restore();
  }

  footer(ctx, text) {
    const { width, height } = VIEW;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10, 4, 18, 0.6)';
    roundRect(ctx, width / 2 - tw / 2 - 14, height - 34, tw + 28, 26, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 233, 176, 0.95)';
    ctx.fillText(text, width / 2, height - 15);
    ctx.restore();
  }
}
