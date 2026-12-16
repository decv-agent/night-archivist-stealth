// Rendering: a moonlit archive seen from above, drawn entirely with canvas paths.
// Vision cones are raycast fans clipped by the same cover that blocks sight in world.js,
// so what the player sees is exactly what a warden sees — amber while calm, deepening to
// red as the meter fills, with ? and ! over heads and a meter arc. Lamp pools glow, shadow
// corners stay near-black, moonlight falls in shafts from high windows, dust drifts.
// The archivist is a hooded teal figure with a pale scarf; wardens carry lanterns.
// HUD: mission, objective, timer, pebbles, alarms, and an eye that opens as danger rises.

import { W, H } from './levels.js';
import { clamp, dist, lightAt } from './world.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Distance along a ray to the nearest cover rect (or range): clips vision cones at walls.
function rayHit(level, x, y, angle, range) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = range;
  for (const r of level.walls) {
    let t0 = 0, t1 = best;
    for (const [o, d, lo, hi] of [[x, dx, r.x, r.x + r.w], [y, dy, r.y, r.y + r.h]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 1; t1 = 0; break; } }
      else {
        let ta = (lo - o) / d, tb = (hi - o) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) break;
      }
    }
    if (t0 <= t1 && t0 > 0.5 && t0 < best) best = t0;
  }
  return best;
}

function cone(ctx, level, x, y, angle, half, range, fill) {
  const steps = 42;
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i <= steps; i++) {
    const a = angle - half + (2 * half * i) / steps;
    const d = rayHit(level, x, y, a, range);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

const BOOK_COLORS = ['#7a3b3b', '#3b5a7a', '#3f6b4f', '#8a6d3b', '#5e3b7a', '#94502e', '#2e6b6b', '#a03d5c'];

function drawWall(ctx, w, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(w.x + 5, w.y + 7, w.w, w.h); // cast shadow
  if (w.kind === 'shelf') {
    ctx.fillStyle = '#3a2a1c'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#241a10'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
    const horiz = w.w >= w.h, len = horiz ? w.w : w.h;
    for (let s = 6; s < len - 8;) {
      const bw = 7 + r() * 9;
      ctx.fillStyle = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)];
      if (horiz) ctx.fillRect(w.x + s, w.y + 5, bw - 1.5, w.h - 10);
      else ctx.fillRect(w.x + 5, w.y + s, w.w - 10, bw - 1.5);
      s += bw;
    }
    ctx.fillStyle = 'rgba(255,220,150,0.10)';
    if (horiz) ctx.fillRect(w.x, w.y, w.w, 4); else ctx.fillRect(w.x, w.y, 4, w.h);
  } else if (w.kind === 'crate') {
    ctx.fillStyle = '#5a4630'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#3d2e1f'; ctx.lineWidth = 3; ctx.strokeRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
    ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + w.w, w.y + w.h);
    ctx.moveTo(w.x + w.w, w.y); ctx.lineTo(w.x, w.y + w.h); ctx.stroke();
    ctx.fillStyle = 'rgba(255,225,170,0.12)'; ctx.fillRect(w.x, w.y, w.w, 5);
  } else if (w.kind === 'desk') {
    ctx.fillStyle = '#4a3421'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#2e2013'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
    for (let i = 0; i < 5; i++) { // scattered papers and a green banker's lamp
      ctx.fillStyle = i ? '#d8cfb4' : '#cfc3a2';
      ctx.save(); ctx.translate(w.x + 14 + r() * (w.w - 28), w.y + 10 + r() * (w.h - 20)); ctx.rotate(r() - 0.5);
      ctx.fillRect(-9, -6, 18, 12); ctx.restore();
    }
    const lx = w.x + w.w / 2, ly = w.y + w.h / 2;
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    g.addColorStop(0, 'rgba(140,255,190,0.35)'); g.addColorStop(1, 'rgba(140,255,190,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e7d5b'; ctx.beginPath(); ctx.ellipse(lx, ly, 13, 8, 0, 0, 7); ctx.fill();
  } else if (w.kind === 'planter') {
    ctx.fillStyle = '#33302a'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#1f1d18'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
    for (let i = 0; i < w.w * w.h / 260; i++) {
      const px = w.x + 8 + r() * (w.w - 16), py = w.y + 8 + r() * (w.h - 16);
      ctx.fillStyle = ['#2e6b45', '#3c8557', '#25573a', '#4a9a68'][Math.floor(r() * 4)];
      ctx.beginPath(); ctx.ellipse(px, py, 9 + r() * 8, 5 + r() * 5, r() * 3, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#d88cae'; ctx.beginPath(); ctx.arc(w.x + 12 + r() * (w.w - 24), w.y + 10 + r() * (w.h - 20), 3, 0, 7); ctx.fill(); }
  } else { // pillar
    ctx.fillStyle = '#4c4666'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#5d5680'; ctx.fillRect(w.x + 5, w.y + 5, w.w - 10, w.h - 10);
    ctx.strokeStyle = '#2c2844'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
    ctx.strokeStyle = '#c9a45c'; ctx.strokeRect(w.x + 9, w.y + 9, w.w - 18, w.h - 18);
  }
  ctx.restore();
}

function drawFigure(ctx, x, y, angle, stepPhase, palette, lantern) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(3, 6, 15, 8, 0, 0, 7); ctx.fill();
  const bob = Math.sin(stepPhase) * 2.2;
  ctx.rotate(angle);
  // feet
  ctx.fillStyle = '#14121e';
  ctx.beginPath(); ctx.ellipse(-4 + bob, -8, 6, 4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-4 - bob, 8, 6, 4, 0, 0, 7); ctx.fill();
  // coat body
  const g = ctx.createRadialGradient(2, -3, 3, 0, 0, 17);
  g.addColorStop(0, palette.light); g.addColorStop(1, palette.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 13.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // shoulders / arms
  ctx.fillStyle = palette.dark;
  ctx.beginPath(); ctx.ellipse(7, -12, 7, 5, 0.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, 12, 7, 5, -0.5, 0, 7); ctx.fill();
  // head + hood or cap
  ctx.fillStyle = palette.skin;
  ctx.beginPath(); ctx.arc(5, 0, 7.2, 0, 7); ctx.fill();
  ctx.fillStyle = palette.hood;
  ctx.beginPath(); ctx.arc(2.5, 0, 8.4, Math.PI * 0.55, Math.PI * 1.45); ctx.lineTo(2.5, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, 0, 8.6, 8.6, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
  if (palette.scarf) { // the archivist's pale scarf trails behind
    ctx.strokeStyle = palette.scarf; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, 2);
    ctx.quadraticCurveTo(-16, 4 + Math.sin(stepPhase * 0.7) * 3, -24, 8 + Math.cos(stepPhase * 0.6) * 4);
    ctx.stroke();
  }
  if (lantern) { // warden's lantern, held ahead-right, warm core
    const lx = 16, ly = 13;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 60);
    lg.addColorStop(0, 'rgba(255,196,96,0.5)'); lg.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 60, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2118'; ctx.fillRect(lx - 4, ly - 5, 8, 10);
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(lx - 2.4, ly - 3.4, 4.8, 6.8);
  }
  ctx.restore();
}

export function drawWorld(ctx, world, view) {
  const L = world.level, t = world.time, p = world.player;
  const theme = L.theme;
  // floor: checker of stone tiles + a great rug
  ctx.fillStyle = theme.floor; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = theme.floorAlt;
  for (let ty = 0; ty < H / 64; ty++) for (let tx = 0; tx < W / 64; tx++)
    if ((tx + ty) % 2 === 0) ctx.fillRect(tx * 64, ty * 64, 64, 64);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = theme.rug; ctx.fillRect(330, 205, 620, 310);
  ctx.strokeStyle = theme.rugEdge; ctx.lineWidth = 3; ctx.strokeRect(342, 217, 596, 286);
  ctx.lineWidth = 1.2; ctx.strokeRect(358, 233, 564, 254);
  ctx.save(); ctx.translate(640, 360); ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(227,200,120,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(-70, -70, 140, 140); ctx.restore();

  // moonlight shafts from high windows (top edge)
  for (const wx of [220, 640, 1060]) {
    const g = ctx.createLinearGradient(wx, 0, wx - 130, 430);
    g.addColorStop(0, 'rgba(170,200,255,0.13)'); g.addColorStop(1, 'rgba(170,200,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(wx - 70, 0); ctx.lineTo(wx + 70, 0); ctx.lineTo(wx - 40, 430); ctx.lineTo(wx - 190, 430); ctx.closePath(); ctx.fill();
  }
  // shadow corners, then lamp pools
  for (const s of L.shadows) {
    const g = ctx.createRadialGradient(s.x + s.w / 2, s.y + s.h / 2, 10, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 0.72);
    g.addColorStop(0, 'rgba(4,6,16,0.62)'); g.addColorStop(1, 'rgba(4,6,16,0)');
    ctx.fillStyle = g; ctx.fillRect(s.x - 40, s.y - 40, s.w + 80, s.h + 80);
  }
  for (const l of L.lamps) {
    const flicker = 0.92 + 0.08 * Math.sin(t * 7 + l.x);
    const g = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r * flicker);
    g.addColorStop(0, 'rgba(255,205,110,0.34)'); g.addColorStop(0.55, 'rgba(255,180,80,0.13)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2c18'; ctx.beginPath(); ctx.arc(l.x, l.y, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, 7); ctx.fill();
  }

  // patrol routes, faint dotted — the readable rhythm of the room
  ctx.save(); ctx.setLineDash([2, 9]); ctx.strokeStyle = 'rgba(200,210,255,0.16)'; ctx.lineWidth = 2;
  for (const g of world.guards) {
    ctx.beginPath(); g.path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();

  // exit door + objective lectern + terminal
  drawDoor(ctx, L.exit, world.hasObjective, t);
  if (!world.hasObjective) drawObjective(ctx, L.objective, L.objectiveName, t);
  if (L.terminal) drawTerminal(ctx, L.terminal, world.time < world.camBlindUntil, t);

  // lasers under figures
  for (const l of world.lasers) {
    ctx.fillStyle = '#22242e';
    ctx.beginPath(); ctx.arc(l.x1, l.y1, 6, 0, 7); ctx.arc(l.x2, l.y2, 6, 0, 7); ctx.fill();
    if (l.on) {
      ctx.strokeStyle = 'rgba(255,60,70,0.28)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,90,100,0.25)'; ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  // vision cones (cameras first, cooler; guards warmer, reddening with meter)
  const blind = world.time < world.camBlindUntil;
  for (const c of world.cameras) {
    if (!blind) cone(ctx, L, c.x, c.y, c.angle, 0.46, 215,
      c.meter > 0.05 ? `rgba(255,${Math.floor(120 - c.meter * 80)},70,${0.13 + c.meter * 0.16})` : 'rgba(110,180,255,0.12)');
  }
  for (const g of world.guards) {
    const m = g.meter;
    const fill = g.state === 'chase' ? 'rgba(255,45,55,0.30)'
      : `rgba(255,${Math.floor(196 - m * 130)},${Math.floor(84 - m * 50)},${0.15 + m * 0.17})`;
    cone(ctx, L, g.x, g.y, g.angle, 0.60, 238, fill);
  }

  // cover
  L.walls.forEach((w, i) => drawWall(ctx, w, 1000 + world.levelIndex * 977 + i * 131));

  // cameras on the walls
  for (const c of world.cameras) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.angle);
    ctx.fillStyle = '#20242f'; ctx.fillRect(-6, -8, 20, 16);
    ctx.fillStyle = blind ? '#3a3f4d' : (Math.sin(t * 4) > 0 ? '#ff4757' : '#7a1f28');
    ctx.beginPath(); ctx.arc(12, 0, 4.4, 0, 7); ctx.fill();
    ctx.restore();
    if (c.meter > 0.03 && !blind) meterArc(ctx, c.x, c.y - 22, c.meter, '#6eb4ff');
  }

  // pebble in flight + landing ripple
  if (world.pebble) {
    const pb = world.pebble;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(pb.x, pb.y + 4, 5, 2.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfd6e4'; ctx.beginPath(); ctx.arc(pb.x, pb.y - (pb.h || 0), 4, 0, 7); ctx.fill();
  }
  if (view.ripple && view.ripple.t < 1) {
    const r = view.ripple;
    ctx.strokeStyle = `rgba(220,230,255,${0.55 * (1 - r.t)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, 8 + r.t * 90, 0, 7); ctx.stroke();
  }
  // aim reticle for the next pebble
  if (view.mouse && view.screen === 'play' && world.pebblesLeft > 0) {
    const d = dist(p.x, p.y, view.mouse.x, view.mouse.y);
    const reach = Math.min(d, 330), a = Math.atan2(view.mouse.y - p.y, view.mouse.x - p.x);
    const ax = p.x + Math.cos(a) * reach, ay = p.y + Math.sin(a) * reach;
    ctx.strokeStyle = 'rgba(220,230,255,0.5)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo((p.x + ax) / 2, (p.y + ay) / 2 - 34, ax, ay); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(ax, ay, 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 11, ay); ctx.lineTo(ax + 11, ay); ctx.moveTo(ax, ay - 11); ctx.lineTo(ax, ay + 11); ctx.stroke();
  }

  // noise ring: how loud you are right now
  if (p.moving && view.screen === 'play') {
    ctx.strokeStyle = p.sneaking ? 'rgba(140,220,200,0.20)' : 'rgba(255,210,130,0.28)';
    ctx.lineWidth = 1.6; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.noise, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }

  // figures
  for (const g of world.guards)
    drawFigure(ctx, g.x, g.y, g.angle, g.stepPhase,
      { light: '#8a4a3a', dark: '#4c2a20', hood: '#33201a', skin: '#d9a877' }, true);
  const light = lightAt(L, p.x, p.y);
  ctx.save(); ctx.globalAlpha = clamp(0.45 + light * 0.55, 0, 1);
  drawFigure(ctx, p.x, p.y, p.angle, p.stepPhase,
    { light: '#2e8b8b', dark: '#17504f', hood: '#0f3538', skin: '#e8c39a', scarf: '#e8e2cc' }, false);
  ctx.restore();
  if (world.hasObjective) { // the ledger under one arm, gilt catching light
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = '#6b1f2a'; ctx.fillRect(-4, 9, 13, 9);
    ctx.strokeStyle = '#e3c878'; ctx.lineWidth = 1.4; ctx.strokeRect(-4, 9, 13, 9);
    ctx.restore();
  }

  // guard state glyphs + meters
  for (const g of world.guards) {
    if (g.meter > 0.03) meterArc(ctx, g.x, g.y - 30, g.meter, g.state === 'chase' ? '#ff4757' : '#ffc45e');
    const glyph = g.state === 'chase' ? '!' : (g.meter >= 0.35 || g.state === 'investigate' || g.state === 'search') ? '?' : '';
    if (glyph) {
      ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.arc(g.x, g.y - 44, 12, 0, 7); ctx.fill();
      ctx.fillStyle = glyph === '!' ? '#ff5b66' : '#ffd98a';
      ctx.fillText(glyph, g.x, g.y - 36);
    }
  }

  // room frame + vignette + danger pulse
  ctx.strokeStyle = theme.wall; ctx.lineWidth = 52; ctx.strokeRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(227,200,120,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(26, 26, W - 52, H - 52);
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 820);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,3,10,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  const danger = world.maxMeter || 0;
  if (danger > 0.25) {
    ctx.strokeStyle = `rgba(255,50,60,${(danger - 0.25) * (0.5 + 0.3 * Math.sin(t * 9))})`;
    ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
  }
  if (world.alarmFlash > 0) { ctx.fillStyle = `rgba(255,40,50,${world.alarmFlash * 0.13})`; ctx.fillRect(0, 0, W, H); }

  // drifting dust in the light
  const r = rng(42 + world.levelIndex);
  ctx.fillStyle = 'rgba(255,240,200,0.35)';
  for (let i = 0; i < 60; i++) {
    const dx = (r() * W + t * (4 + r() * 8)) % W, dy = (r() * H + Math.sin(t * 0.4 + i) * 14 + H) % H;
    ctx.fillRect(dx, dy, 1.8, 1.8);
  }
}

function meterArc(ctx, x, y, m, color) {
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(x, y, 11, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(x, y, 11, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(m, 0, 1))); ctx.stroke();
}

function drawDoor(ctx, exit, open, t) {
  const { x, y } = exit;
  const glow = open ? 0.5 + 0.3 * Math.sin(t * 3.4) : 0.12;
  const g = ctx.createRadialGradient(x, y, 4, x, y, 92);
  g.addColorStop(0, `rgba(120,255,190,${glow})`); g.addColorStop(1, 'rgba(120,255,190,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 92, 0, 7); ctx.fill();
  ctx.fillStyle = '#241a30'; ctx.fillRect(x - 27, y - 40, 54, 80);
  ctx.fillStyle = open ? '#9fe8c0' : '#4a3a5e'; ctx.fillRect(x - 21, y - 34, 42, 68);
  ctx.strokeStyle = '#e3c878'; ctx.lineWidth = 2.4; ctx.strokeRect(x - 27, y - 40, 54, 80);
  ctx.fillStyle = '#e3c878'; ctx.beginPath(); ctx.arc(x + 14, y, 3.6, 0, 7); ctx.fill();
  label(ctx, open ? 'EXIT — GO' : 'EXIT', x, y < 130 ? y + 58 : y - 52, open ? '#9fe8c0' : '#b9a8d8');
}

function drawObjective(ctx, o, name, t) {
  const pulse = 0.5 + 0.28 * Math.sin(t * 3);
  const g = ctx.createRadialGradient(o.x, o.y, 3, o.x, o.y, 84);
  g.addColorStop(0, `rgba(255,215,120,${pulse})`); g.addColorStop(1, 'rgba(255,215,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, 84, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a1c'; ctx.fillRect(o.x - 24, o.y - 8, 48, 26); // lectern
  ctx.save(); ctx.translate(o.x, o.y - 12); ctx.rotate(-0.1 + Math.sin(t * 1.6) * 0.03);
  ctx.fillStyle = '#6b1f2a'; ctx.fillRect(-19, -13, 38, 26);
  ctx.fillStyle = '#efe3c2'; ctx.fillRect(-16, -10, 14, 20); ctx.fillRect(2, -10, 14, 20);
  ctx.strokeStyle = '#e3c878'; ctx.lineWidth = 2; ctx.strokeRect(-19, -13, 38, 26);
  ctx.restore();
  label(ctx, name.toUpperCase(), o.x, o.y - 40, '#ffe2a0');
}

function drawTerminal(ctx, term, blind, t) {
  ctx.fillStyle = '#1c2230'; ctx.fillRect(term.x - 20, term.y - 16, 40, 32);
  ctx.fillStyle = blind ? '#3d5a4a' : (Math.sin(t * 5) > 0 ? '#57d9a3' : '#2e8b6b');
  ctx.fillRect(term.x - 15, term.y - 11, 30, 18);
  ctx.fillStyle = '#0c1410'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
  ctx.fillText(blind ? 'BLIND' : 'CAM', term.x, term.y + 3);
  label(ctx, blind ? 'CAMERAS BLIND' : 'TERMINAL [E]', term.x, term.y - 26, '#9fe8c0');
}

export function label(ctx, text, x, y, color) {
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(8,10,20,0.72)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 19, 5); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, x, y + 1);
}

export function drawHUD(ctx, world, view) {
  const L = world.level;
  ctx.fillStyle = 'rgba(7,9,18,0.82)'; ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(227,200,120,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(W, 46); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#e8e2cc';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(L.name, 18, 29);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = world.hasObjective ? '#9fe8c0' : '#ffd98a';
  ctx.fillText(world.hasObjective ? `▸ Reach the exit with the ${L.objectiveName}` : `▸ Steal the ${L.objectiveName}  [E]`, 420, 29);
  const mm = String(Math.floor(world.time / 60)), ss = String(Math.floor(world.time % 60)).padStart(2, '0');
  ctx.textAlign = 'right'; ctx.fillStyle = '#cdd6f4'; ctx.font = '15px Georgia, serif';
  ctx.fillText(`◐ ${world.pebblesLeft} pebbles    ⚠ ${world.alarms} alarms    ${mm}:${ss}`, W - 118, 29);
  // the eye: opens with the highest detection meter
  const m = world.maxMeter || 0, ex = W - 62, ey = 23;
  ctx.strokeStyle = m > 0.6 ? '#ff5b66' : '#e3c878'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(ex, ey, 22, 3 + m * 10, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = m > 0.6 ? '#ff5b66' : '#e3c878';
  ctx.beginPath(); ctx.arc(ex, ey, 2 + m * 5, 0, 7); ctx.fill();
  if (world.message && world.time < world.messageUntil) {
    ctx.font = 'italic 17px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(world.message).width + 36;
    ctx.fillStyle = 'rgba(7,9,18,0.85)';
    ctx.beginPath(); ctx.roundRect(640 - w / 2, H - 58, w, 34, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(227,200,120,0.5)'; ctx.stroke();
    ctx.fillStyle = '#f2ead2'; ctx.fillText(world.message, 640, H - 36);
  }
  // objective direction arrow at the player's shoulder
  if (view.screen === 'play' && !world.done) {
    const target = world.hasObjective ? L.exit : L.objective;
    const p = world.player, d = dist(p.x, p.y, target.x, target.y);
    if (d > 130) {
      const a = Math.atan2(target.y - p.y, target.x - p.x);
      const ax = p.x + Math.cos(a) * 44, ay = p.y + Math.sin(a) * 44;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
      ctx.fillStyle = world.hasObjective ? 'rgba(120,255,190,0.85)' : 'rgba(255,217,138,0.85)';
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(5,7,15,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = 640 - w / 2, y = 360 - h / 2;
  ctx.fillStyle = 'rgba(13,16,30,0.94)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(201,164,92,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 10); ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, world, view) {
  const { y } = panel(ctx, 760, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9a45c'; ctx.font = '15px Georgia, serif';
  ctx.fillText('· T H E   A R C H I V E   A F T E R   M I D N I G H T ·', 640, y + 58);
  ctx.fillStyle = '#f2ead2'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('The Night Archivist', 640, y + 126);
  ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = '#b9c4e4';
  ctx.fillText('Three ledgers. Eleven wardens. Leave no ripple.', 640, y + 160);
  ctx.font = '16.5px Georgia, serif'; ctx.fillStyle = '#d8d2bc';
  const lines = [
    'Slip past lantern-lit vision cones, hide in shadow and behind shelves,',
    'throw pebbles to pull wardens off their rounds, blind the cameras,',
    'mind the tripwires — steal each ledger and reach the exit unseen.',
  ];
  lines.forEach((s, i) => ctx.fillText(s, 640, y + 202 + i * 26));
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#9fb0d8';
  ctx.fillText('WASD / arrows — move        SHIFT — sneak (slow, quiet, harder to see)', 640, y + 306);
  ctx.fillText('Mouse + click / SPACE — throw pebble        E — steal · hack        R — restart', 640, y + 332);
  ctx.fillText('P — pause        M — mute        1 · 2 · 3 — choose mission', 640, y + 358);
  const pulse = 0.72 + 0.28 * Math.sin(view.now * 3.2);
  ctx.font = 'bold 23px Georgia, serif'; ctx.fillStyle = `rgba(159,232,192,${pulse})`;
  ctx.fillText(`▶  Press ENTER — ${world.level.name}`, 640, y + 416);
  ctx.font = 'italic 14.5px Georgia, serif'; ctx.fillStyle = '#8b96b8';
  ctx.fillText(world.level.brief, 640, y + 450);
  ctx.fillText('A perfect run is rated GHOST. The wardens keep their rounds either way.', 640, y + 476);
}

export function drawEnd(ctx, world, view) {
  const L = world.level;
  if (world.caught) {
    const { y } = panel(ctx, 640, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5b66'; ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('CAUGHT', 640, y + 92);
    ctx.fillStyle = '#e8e2cc'; ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(world.caughtBy, 640, y + 134);
    ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#b9c4e4';
    ctx.fillText(`Survived ${Math.floor(world.time)}s · ${world.alarms} alarm${world.alarms === 1 ? '' : 's'} · seen ${world.timesSeen}×`, 640, y + 176);
    ctx.fillText('Sneak in shadow, break line of sight, let a pebble do the talking.', 640, y + 206);
    ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#9fe8c0';
    ctx.fillText('Press R to slip back in', 640, y + 262);
    return;
  }
  const last = world.levelIndex === 2;
  const { y } = panel(ctx, 700, last ? 470 : 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9a45c'; ctx.font = '15px Georgia, serif';
  ctx.fillText(last ? '· T H E   A R C H I V E   I S   Q U I E T   A G A I N ·' : '· M I S S I O N   C O M P L E T E ·', 640, y + 56);
  const rating = world.rating();
  ctx.fillStyle = rating === 'GHOST' ? '#9fe8c0' : '#f2ead2';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.fillText(rating, 640, y + 128);
  ctx.font = 'italic 18px Georgia, serif'; ctx.fillStyle = '#b9c4e4';
  ctx.fillText(
    rating === 'GHOST' ? 'Never seen, never heard. The ledger simply… left.'
    : rating === 'UNSEEN' ? 'No warden ever made you. The alarms argue otherwise.'
    : rating === 'SHADOW' ? 'A shape, a rumour, gone before the lantern turned.'
    : 'You got out. The archive will be telling this story for weeks.', 640, y + 164);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#e8e2cc';
  const mm = Math.floor(world.time / 60), ss = String(Math.floor(world.time % 60)).padStart(2, '0');
  ctx.fillText(`${L.objectiveName} secured in ${mm}:${ss} · seen ${world.timesSeen}× · ${world.alarms} alarms · ${world.pebblesUsed} pebbles`, 640, y + 210);
  ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Score ${world.score()}`, 640, y + 256);
  if (last) {
    const c = world.campaign;
    ctx.font = '16.5px Georgia, serif'; ctx.fillStyle = '#d8d2bc';
    ctx.fillText(`Campaign: ${c.ghost}/3 GHOST · seen ${c.seen}× · ${c.alarms} alarms · ${c.pebbles} pebbles`, 640, y + 300);
    ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#9fe8c0';
    ctx.fillText('Press ENTER to haunt the archive again', 640, y + 356);
  } else {
    ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#9fe8c0';
    ctx.fillText('Press ENTER — next mission', 640, y + 322);
  }
}

export function drawPause(ctx) {
  const { y } = panel(ctx, 460, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2ead2'; ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('Held breath', 640, y + 92);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#b9c4e4';
  ctx.fillText('The wardens wait. Press P to move again.', 640, y + 136);
  ctx.fillText('R — restart mission · M — mute', 640, y + 166);
}
