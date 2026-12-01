// Frostbite Ridge: canvas renderer. Draws the snowfield, its resources, builds and wolves,
// the day/night light, and a HUD in the same hand-drawn style as the world: health and
// hunger bars, day and clock, score, four inventory slots and the three build buttons.
import { BUILD_INFO, BUILD_ORDER, COSTS, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2a2f2a';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function clockText(time) {
  // Day runs 06:00 to 06:00; night starts at 0.65.
  const minutes = Math.floor(360 + time * 1440) % 1440;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function costText(kind) {
  const c = COSTS[kind];
  const parts = [];
  if (c.wood) parts.push(`${c.wood} wood`);
  if (c.stone) parts.push(`${c.stone} stone`);
  if (c.fiber) parts.push(`${c.fiber} fiber`);
  return parts.join(' ');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Offscreen canvas for the night darkness: the overlay is painted there, light
  // holes are punched out of it, then it is drawn over the world. Punching holes
  // straight on the main canvas would erase the world itself.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const lightCtx = lightCanvas.getContext('2d');

  function drawGround(state, cam) {
    // Sand beach ring, grass inside, water beyond.
    ctx.fillStyle = '#9fc6e2';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = '#eef3fa';
    ctx.fillRect(20, 20, 2160, 1560);
    ctx.fillStyle = '#f7fafd';
    ctx.fillRect(90, 90, 2020, 1420);
    // Mown grass patches, small so the ground reads as texture, not tiles.
    for (let gx = 90; gx < 2110; gx += 64) {
      for (let gy = 90; gy < 1510; gy += 64) {
        const h = ((gx * 31 + gy * 17) % 7) / 7;
        ctx.fillStyle = h > 0.5 ? '#f2f6fb' : '#fafcfe';
        ctx.fillRect(gx, gy, 64, 64);
      }
    }
    // Decoration: tufts, flowers, pebbles, shells.
    for (const d of state.decor) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.scale(d.s, d.s);
      if (d.kind === 'tuft') {
        ctx.strokeStyle = '#8fa8bd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, 0); ctx.lineTo(-6, -9);
        ctx.moveTo(0, 0); ctx.lineTo(0, -11);
        ctx.moveTo(4, 0); ctx.lineTo(6, -9);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = '#e8a0b8';
        ctx.beginPath(); ctx.arc(0, -3, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.arc(0, -3, 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = '#9aa0a8';
        ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#fff3d6';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d8b98a';
        ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawResource(ctx, r) {
    const bob = Math.sin(r.sway + performance.now() / 900) * 1.5;
    if (r.kind === 'tree') {
      // Snowy pine: trunk, three stacked boughs, snow caps.
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(r.x - 4, r.y - 4, 8, 22);
      ctx.fillStyle = '#2f7d4a';
      ctx.beginPath(); ctx.moveTo(r.x - 20, r.y - 6); ctx.lineTo(r.x, r.y - 44); ctx.lineTo(r.x + 20, r.y - 6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r.x - 16, r.y - 24); ctx.lineTo(r.x, r.y - 56); ctx.lineTo(r.x + 16, r.y - 24); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r.x - 11, r.y - 42); ctx.lineTo(r.x, r.y - 66); ctx.lineTo(r.x + 11, r.y - 42); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath(); ctx.moveTo(r.x - 7, r.y - 48); ctx.lineTo(r.x, r.y - 66); ctx.lineTo(r.x + 7, r.y - 48); ctx.closePath(); ctx.fill();
      if (r.hp < r.maxHp) {
        ctx.fillStyle = '#ffb347';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✕'.repeat(r.maxHp - r.hp), r.x, r.y - 72);
      }
    } else if (r.kind === 'rock') {
      ctx.fillStyle = '#8d9299';
      ctx.beginPath();
      ctx.moveTo(r.x - 18, r.y + 10); ctx.lineTo(r.x - 12, r.y - 14); ctx.lineTo(r.x + 8, r.y - 18);
      ctx.lineTo(r.x + 19, r.y + 2); ctx.lineTo(r.x + 12, r.y + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b7bcc2';
      ctx.beginPath();
      ctx.moveTo(r.x - 12, r.y - 14); ctx.lineTo(r.x + 8, r.y - 18); ctx.lineTo(r.x + 4, r.y - 4); ctx.lineTo(r.x - 8, r.y - 2);
      ctx.closePath(); ctx.fill();
    } else if (r.kind === 'hole') {
      // Ice hole: white rim, dark water, a fish tail breaking the surface.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 20, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e6fb0';
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fb3d9';
      ctx.beginPath(); ctx.ellipse(r.x - 3, r.y - 2, 5, 3, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2f6f9e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x + 4, r.y - 4); ctx.lineTo(r.x + 10, r.y - 10); ctx.lineTo(r.x + 12, r.y - 4); ctx.stroke();
    } else {
      ctx.strokeStyle = '#a8bfd0';
      ctx.lineWidth = 2;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(r.x + dx, r.y + 6); ctx.quadraticCurveTo(r.x + dx + 3, r.y - 8, r.x + dx + 7, r.y - 14); ctx.stroke();
      }
    }
  }

  function drawStructure(ctx, s, time) {
    if (s.kind === 'campfire') {
      const flick = Math.sin(time * 9 + s.x) * 2 + Math.sin(time * 23) * 1.5;
      ctx.fillStyle = '#8d9299';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 10, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath(); ctx.moveTo(s.x - 10, s.y + 6); ctx.quadraticCurveTo(s.x - 12, s.y - 16 - flick, s.x, s.y - 26 - flick); ctx.quadraticCurveTo(s.x + 12, s.y - 16 - flick, s.x + 10, s.y + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.moveTo(s.x - 6, s.y + 6); ctx.quadraticCurveTo(s.x - 7, s.y - 10 - flick, s.x, s.y - 16 - flick); ctx.quadraticCurveTo(s.x + 7, s.y - 10 - flick, s.x + 6, s.y + 6); ctx.closePath(); ctx.fill();
      // Warm glow ring.
      const g = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 90);
      g.addColorStop(0, 'rgba(255,180,60,0.30)');
      g.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s.x, s.y, 90, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'shelter') {
      // Igloo: snow dome with a dark doorway and block lines.
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath(); ctx.arc(s.x, s.y + 14, 34, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c8d6e2';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y + 14, 24, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(s.x, s.y + 14, 14, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      ctx.fillStyle = '#1c2a38';
      ctx.beginPath(); ctx.moveTo(s.x - 9, s.y + 14); ctx.lineTo(s.x - 5, s.y - 4); ctx.lineTo(s.x + 5, s.y - 4); ctx.lineTo(s.x + 9, s.y + 14); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#7a5230';
      for (const [dx, dy] of [[-12, -8], [12, -8], [0, 10]]) {
        ctx.beginPath(); ctx.moveTo(s.x + dx - 5, s.y + dy + 12); ctx.lineTo(s.x + dx, s.y + dy - 14); ctx.lineTo(s.x + dx + 5, s.y + dy + 12); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#a8a8a8';
      ctx.beginPath(); ctx.moveTo(s.x - 16, s.y + 12); ctx.lineTo(s.x + 16, s.y + 12); ctx.lineTo(s.x + 10, s.y + 16); ctx.lineTo(s.x - 10, s.y + 16); ctx.closePath(); ctx.fill();
    }
  }

  function drawWolf(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const ang = Math.atan2(0, 1);
    void ang;
    ctx.fillStyle = e.flash > 0 ? '#ff8a8a' : '#cdd8e2';
    // Body, head, ears, tail.
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(18, -4, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -12); ctx.lineTo(15, -22); ctx.lineTo(20, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(24, -22); ctx.lineTo(27, -11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-18, -2); ctx.quadraticCurveTo(-32, -10, -30, 2); ctx.quadraticCurveTo(-24, 2, -18, 4); ctx.closePath(); ctx.fill();
    // Legs.
    ctx.fillStyle = '#9fb0bf';
    for (const lx of [-12, -4, 6, 13]) ctx.fillRect(lx - 2, 6, 4, 9);
    // Eyes glow at night.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(21, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(25, -5, 2.2, 0, Math.PI * 2); ctx.fill();
    // HP pips.
    if (e.hp < 30) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(-16, -30, 32, 5);
      ctx.fillStyle = '#ff5b6e';
      ctx.fillRect(-16, -30, 32 * (e.hp / 30), 5);
    }
    ctx.restore();
  }

  function drawPlayer(ctx, p, swingAngle, swingActive, swingTimer) {
    ctx.save();
    ctx.translate(p.x, p.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Legs (walk bob).
    const bob = p.moving ? Math.sin(performance.now() / 90) * 3 : 0;
    ctx.fillStyle = '#3d5a80';
    ctx.fillRect(-8, 4 + bob, 6, 12);
    ctx.fillRect(2, 4 - bob, 6, 12);
    // Body: green tunic.
    ctx.fillStyle = '#2f6f9e';
    roundRect(ctx, -12, -12, 24, 18, 6);
    ctx.fill();
    // Arms.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(-13, -2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(13, -2, 4.5, 0, Math.PI * 2); ctx.fill();
    // Head + straw hat.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(0, -20, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath(); ctx.ellipse(0, -24, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-7, -32, 14, 8);
    // Axe in hand, swung with the attack.
    const armAngle = swingActive ? swingAngle + Math.PI / 2 : p.facing;
    ctx.save();
    ctx.translate(13, -2);
    ctx.rotate(armAngle - Math.PI / 2 + (swingActive ? (0.38 - swingTimer) * 6 : 0));
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 16); ctx.stroke();
    ctx.fillStyle = '#b8bcc2';
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(12, 16); ctx.lineTo(0, 20); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawHUD(state, screen, best) {
    const p = state.player;
    const night = state.time >= 0.65;
    // Top-left panel: health, hunger, day + clock.
    ctx.fillStyle = 'rgba(12,20,14,0.66)';
    roundRect(ctx, 12, 12, 320, 108, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('FROSTBITE RIDGE', 24, 38);
    bar(ctx, 24, 48, 200, 16, p.hp / 100, '#e5484d', `HP ${Math.ceil(p.hp)}`);
    bar(ctx, 24, 70, 200, 16, p.hunger / 100, '#f5a623', `FOOD ${Math.ceil(p.hunger)}`);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Day ${state.day}  ·  ${clockText(state.time)}  ·  ${night ? 'NIGHT' : 'DAY'}`, 24, 110);
    // Top-right: score + best.
    ctx.fillStyle = 'rgba(12,20,14,0.66)';
    roundRect(ctx, VIEW_W - 212, 12, 200, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${state.score}`, VIEW_W - 24, 38);
    ctx.fillStyle = '#cfe8c9';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best ${best}   ·   Wolves down ${state.kills}`, VIEW_W - 24, 62);
    // Messages under the panel.
    ctx.textAlign = 'left';
    ctx.font = '14px system-ui, sans-serif';
    state.messages.forEach((m, i) => {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - m.t / 7)})`;
      ctx.fillText(m.text, 24, 146 + i * 20);
    });
    // Bottom: inventory slots + build hotbar.
    const slots = [
      ['WOOD', 'Wood', p.wood],
      ['STONE', 'Stone', p.stone],
      ['FISH', 'Fish', p.fish],
      ['FIBER', 'Fiber', p.fiber],
    ];
    const panelW = 4 * 86 + 3 * 160 + 40;
    const px = (VIEW_W - panelW) / 2;
    const py = VIEW_H - 78;
    ctx.fillStyle = 'rgba(12,20,14,0.66)';
    roundRect(ctx, px, py, panelW, 66, 10);
    ctx.fill();
    slots.forEach((s, i) => {
      const x = px + 10 + i * 86;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      roundRect(ctx, x, py + 9, 74, 48, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s[0], x + 37, py + 32);
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(String(s[2]), x + 37, py + 50);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#cfe8c9';
      ctx.fillText(s[1], x + 37, py + 20);
    });
    BUILD_ORDER.forEach((kind, i) => {
      const x = px + 10 + 4 * 86 + i * 160;
      const info = BUILD_INFO[kind];
      const selected = state.selectedBuild === i;
      ctx.fillStyle = selected ? 'rgba(255,217,77,0.30)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, x, py + 9, 150, 48, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = selected ? 2 : 1;
      roundRect(ctx, x, py + 9, 150, 48, 8);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${info.key}] ${info.name}`, x + 8, py + 28);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(costText(kind), x + 8, py + 46);
    });
    // Controls hint.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · click/Space chop & fight · E gather · F eat · 1-3 build · B place · P pause', VIEW_W - 14, VIEW_H - 6);
    // Night danger banner.
    if (night && state.enemies.length > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = '#ff5b6e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`! ${state.enemies.length} ${state.enemies.length > 1 ? 'wolves' : 'wolf'} hunting — stay near the fire!`, VIEW_W / 2, 140);
    }
  }

  function drawOverlay(state, screen, best) {
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,18,12,0.62)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FROSTBITE RIDGE', VIEW_W / 2, 220);
      ctx.fillStyle = '#fff';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('Stranded in the snow. The blizzard bites. The wolves come out at night.', VIEW_W / 2, 262);
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillStyle = '#cfe8c9';
      ctx.fillText('Chop pines · crack rocks · fish the ice holes · build a fire pit, an igloo, spike traps', VIEW_W / 2, 300);
      ctx.fillText('Eat to stay alive — survive as many days as you can.', VIEW_W / 2, 326);
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('Press Space or click to start', VIEW_W / 2, 400);
      ctx.fillStyle = '#cfe8c9';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('WASD / arrows move · mouse aims · click or Space chops & fights · E gathers · F eats · 1-3 build, B places', VIEW_W / 2, 440);
      if (best > 0) {
        ctx.fillStyle = '#fff';
        ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 478);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,18,12,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 10);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Press P or Space to keep surviving', VIEW_W / 2, VIEW_H / 2 + 28);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(20,4,6,0.72)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ff8a8a';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('The ridge wins…', VIEW_W / 2, 260);
      ctx.fillStyle = '#fff';
      ctx.font = '21px system-ui, sans-serif';
      ctx.fillText(`You survived ${state.day} day${state.day > 1 ? 's' : ''} · gathered ${state.gathered} · built ${state.built} · wolves down ${state.kills}`, VIEW_W / 2, 306);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(`Score ${state.score}   ·   Best ${Math.max(best, state.score)}`, VIEW_W / 2, 352);
      ctx.fillStyle = '#cfe8c9';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Press Space or click to try again', VIEW_W / 2, 410);
    }
  }

  function draw(state, screen, best, daylight) {
    const p = state.player;
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const cam = {
      x: Math.min(2200 - VIEW_W, Math.max(0, p.x - VIEW_W / 2)),
      y: Math.min(1600 - VIEW_H, Math.max(0, p.y - VIEW_H / 2)),
    };
    drawGround(state, cam);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Sort everything by y so nearer things overlap farther ones.
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, draw: () => drawResource(ctx, r) });
    for (const s of state.structures) drawables.push({ y: s.y + 10, draw: () => drawStructure(ctx, s, state.time * 150) });
    for (const e of state.enemies) drawables.push({ y: e.y, draw: () => drawWolf(ctx, e) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawPlayer(ctx, p, state.swingAngle, state.swingActive, state.swingTimer);
    // Particles and floating numbers.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // --- night darkness with light holes around the player and each campfire ---
    const dark = 1 - daylight;
    if (dark > 0.03) {
      lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
      lightCtx.fillStyle = `rgba(6,10,34,${(dark * 0.72).toFixed(3)})`;
      lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
      lightCtx.globalCompositeOperation = 'destination-out';
      const lights = [{ x: p.x - cam.x, y: p.y - cam.y, r: 190 }];
      for (const s of state.structures) {
        if (s.kind === 'campfire') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 230 });
      }
      for (const l of lights) {
        const g = lightCtx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = g;
        lightCtx.beginPath(); lightCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2); lightCtx.fill();
      }
      lightCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(lightCanvas, 0, 0);
    }
    // Hurt flash.
    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,40,40,${(state.hurtFlash * 0.35).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // Drifting snow, heavier at night.
    const flakeCount = state.time >= 0.65 ? 130 : 60;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < flakeCount; i += 1) {
      const fx = (i * 173 + performance.now() / 28) % (VIEW_W + 40) - 20;
      const fy = (i * 619 + performance.now() / 14) % (VIEW_H + 20) - 10;
      ctx.beginPath(); ctx.arc(fx, fy, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    drawHUD(state, screen, best);
    drawOverlay(state, screen, best);
  }

  return { draw };
}
