// The stealth simulation. A guard is a small state machine — patrol, suspicious (stops and
// stares while its meter climbs), investigate (walks to a noise or a pebble's landing),
// chase (meter full: alarm raised, it runs at the archivist), search (sweeps the last seen
// spot), return — and every transition is driven by what it can actually see: a vision cone
// clipped by cover, detection rate scaled by distance, light, shadow and whether the
// archivist is sneaking. Running is loud, walking is audible nearby, sneaking is near-silent.
// Cameras fill a slower meter and call every warden to the spot; tripwires raise the alarm
// when crossed lit. Nothing here knows about pixels on a screen; render.js draws this state,
// and shots.js stages it, so screenshots are the real rules at a chosen moment.

import { LEVELS, W, H } from './levels.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
export function turnToward(cur, target, maxStep) {
  const d = angDiff(target, cur);
  return cur + clamp(d, -maxStep, maxStep);
}

// Segment vs axis-aligned rect (slab test): the line-of-sight primitive for all cover.
export function segHitsRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; }
    else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
  }
  return true;
}
export function losClear(level, x1, y1, x2, y2) {
  for (const w of level.walls) if (segHitsRect(x1, y1, x2, y2, w)) return false;
  return true;
}
function collide(level, e, r) {
  e.x = clamp(e.x, 26 + r, W - 26 - r); e.y = clamp(e.y, 26 + r, H - 26 - r);
  for (const w of level.walls) {
    const nx = clamp(e.x, w.x, w.x + w.w), ny = clamp(e.y, w.y, w.y + w.h);
    const d = dist(e.x, e.y, nx, ny);
    if (d < r) {
      if (d < 0.001) { e.y = w.y - r; continue; }
      e.x = nx + (e.x - nx) / d * r; e.y = ny + (e.y - ny) / d * r;
    }
  }
}
export function lightAt(level, x, y) {
  let light = 0.35;
  for (const l of level.lamps) { const d = dist(x, y, l.x, l.y); if (d < l.r) light = Math.max(light, 0.35 + 0.85 * (1 - d / l.r)); }
  for (const s of level.shadows) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) light *= 0.32;
  return clamp(light, 0.08, 1.2);
}

const GUARD_RANGE = 238, GUARD_HALF = 0.60, CAM_RANGE = 215, CAM_HALF = 0.46;

export class World {
  constructor(levelIndex = 0) { this.load(levelIndex); this.campaign = { time: 0, alarms: 0, seen: 0, pebbles: 0, ghost: 0 }; }

  load(i) {
    this.levelIndex = i;
    this.level = LEVELS[i];
    const L = this.level;
    this.time = 0; this.alarms = 0; this.timesSeen = 0; this.pebblesUsed = 0;
    this.hasObjective = false; this.done = false; this.caught = false; this.caughtBy = '';
    this.camBlindUntil = -1; this.alarmFlash = 0; this.message = ''; this.messageUntil = 0;
    this.player = { x: L.start.x, y: L.start.y, angle: -Math.PI / 2, speedNow: 0, sneaking: false, moving: false, stepPhase: 0, noise: 0 };
    this.pebblesLeft = L.pebbles; this.pebble = null; this.throwCd = 0;
    this.guards = L.guards.map((g, gi) => ({
      x: g.path[0][0], y: g.path[0][1], angle: Math.atan2(g.path[1][1] - g.path[0][1], g.path[1][0] - g.path[0][0]),
      path: g.path, wp: 1 % g.path.length, speed: g.speed, pause: g.pause,
      state: 'patrol', meter: 0, wait: 0, tx: 0, ty: 0, lastSeen: null, lostFor: 0, lookPhase: gi * 1.7, stepPhase: gi * 2.1, alerted: false,
    }));
    this.cameras = L.cameras.map(c => ({ ...c, angle: c.base, meter: 0, cooldown: 0 }));
    this.lasers = L.lasers.map(l => ({ ...l, on: true, wasOnPlayer: false }));
    this.events = [];
  }

  say(text, secs = 3.2) { this.message = text; this.messageUntil = this.time + secs; }
  emit(kind) { this.events.push(kind); }

  rating() {
    if (this.timesSeen === 0 && this.alarms === 0) return 'GHOST';
    if (this.timesSeen === 0) return 'UNSEEN';
    if (this.timesSeen <= 2 && this.alarms <= 1) return 'SHADOW';
    return 'RIPPLE';
  }
  score() {
    const base = 1000, ghostBonus = this.rating() === 'GHOST' ? 500 : this.rating() === 'UNSEEN' ? 300 : 0;
    return Math.max(50, base + ghostBonus - Math.floor(this.time) * 2 - this.alarms * 120 - this.timesSeen * 80 - this.pebblesUsed * 10);
  }

  // input: {mx,my in -1..1, sneak, throwTo:{x,y}|null, interact}
  step(dt, input) {
    if (this.done || this.caught) return;
    this.time += dt; this.throwCd = Math.max(0, this.throwCd - dt);
    this.alarmFlash = Math.max(0, this.alarmFlash - dt);
    const L = this.level, p = this.player;

    // --- archivist movement: sneak is slow and quiet, run is fast and loud
    const mag = Math.hypot(input.mx, input.my);
    p.sneaking = !!input.sneak;
    p.moving = mag > 0.01;
    const speed = p.sneaking ? 92 : 196;
    if (p.moving) {
      p.x += input.mx / mag * speed * dt; p.y += input.my / mag * speed * dt;
      p.angle = turnToward(p.angle, Math.atan2(input.my, input.mx), 14 * dt);
      p.stepPhase += dt * (p.sneaking ? 6 : 11);
    }
    p.speedNow = p.moving ? speed : 0;
    p.noise = !p.moving ? 0 : p.sneaking ? 14 : 96;
    collide(L, p, 13);

    // --- pebble distraction: arcs to the aim point, lands with a clink guards investigate
    if (input.throwTo && this.pebblesLeft > 0 && this.throwCd <= 0 && !this.pebble) {
      const d = dist(p.x, p.y, input.throwTo.x, input.throwTo.y);
      const reach = Math.min(d, 330), a = Math.atan2(input.throwTo.y - p.y, input.throwTo.x - p.x);
      this.pebble = { x: p.x, y: p.y, sx: p.x, sy: p.y, tx: p.x + Math.cos(a) * reach, ty: p.y + Math.sin(a) * reach, t: 0, dur: 0.32 + reach / 900 };
      this.pebblesLeft--; this.pebblesUsed++; this.throwCd = 0.5; this.emit('throw');
    }
    if (this.pebble) {
      const pb = this.pebble; pb.t += dt;
      const k = clamp(pb.t / pb.dur, 0, 1);
      pb.x = pb.sx + (pb.tx - pb.sx) * k; pb.y = pb.sy + (pb.ty - pb.sy) * k; pb.h = Math.sin(k * Math.PI) * 46;
      if (k >= 1) { this.noiseAt(pb.tx, pb.ty, 185, 'pebble'); this.emit('clink'); this.pebble = null; }
    }

    // --- hearing: footsteps inside the noise radius turn heads
    if (p.noise > 0) this.noiseAt(p.x, p.y, p.noise, 'steps');

    // --- interact: objective, terminal, exit
    if (input.interact) {
      if (!this.hasObjective && dist(p.x, p.y, L.objective.x, L.objective.y) < 52) {
        this.hasObjective = true; this.emit('pickup');
        this.say(`${L.objectiveName} secured. Reach the exit — still unseen.`);
      } else if (L.terminal && dist(p.x, p.y, L.terminal.x, L.terminal.y) < 52 && this.time > this.camBlindUntil) {
        this.camBlindUntil = this.time + 20; this.emit('hack');
        this.say('Cameras blinded for 20 seconds.');
      }
    }
    if (dist(p.x, p.y, L.exit.x, L.exit.y) < 40) {
      if (this.hasObjective) {
        this.done = true; this.emit('win');
        this.campaign.time += this.time; this.campaign.alarms += this.alarms;
        this.campaign.seen += this.timesSeen; this.campaign.pebbles += this.pebblesUsed;
        if (this.rating() === 'GHOST') this.campaign.ghost++;
      } else if (this.time > this.messageUntil) this.say(`The exit stays shut without the ${L.objectiveName}.`, 2);
    }

    for (const g of this.guards) this.stepGuard(g, dt);
    for (const c of this.cameras) this.stepCamera(c, dt);
    for (const l of this.lasers) this.stepLaser(l, dt);

    // caught: a chasing warden's hand, or blundering into any warden at arm's length
    for (const g of this.guards) {
      const d = dist(p.x, p.y, g.x, g.y);
      if ((g.state === 'chase' && d < 30) || d < 19) {
        this.caught = true; this.caughtBy = g.state === 'chase' ? 'A warden ran you down.' : 'You walked into a warden.';
        this.emit('caught'); break;
      }
    }
    this.maxMeter = Math.max(0, ...this.guards.map(g => g.meter), ...this.cameras.map(c => c.meter));
  }

  noiseAt(x, y, radius, kind) {
    for (const g of this.guards) {
      if (g.state === 'chase') continue;
      if (dist(g.x, g.y, x, y) < radius && (kind === 'pebble' || losClear(this.level, g.x, g.y, x, y) || radius > 60)) {
        if (g.state !== 'investigate' || kind === 'pebble') {
          g.state = 'investigate'; g.tx = x; g.ty = y; g.wait = 0;
          if (kind === 'pebble') g.meter = Math.max(g.meter, 0.18);
        }
      }
    }
  }

  canSee(g, range, half) {
    const p = this.player;
    const d = dist(g.x, g.y, p.x, p.y);
    if (d > range) return 0;
    const toP = Math.atan2(p.y - g.y, p.x - g.x);
    if (d > 34 && Math.abs(angDiff(toP, g.angle)) > half) return 0;
    if (!losClear(this.level, g.x, g.y, p.x, p.y)) return 0;
    const closeness = 1 - d / range;
    const light = lightAt(this.level, p.x, p.y);
    const sneakFactor = p.sneaking ? 0.45 : 1;
    const stillFactor = p.moving ? 1 : 0.55;
    return (0.34 + 1.9 * closeness * closeness) * light * sneakFactor * stillFactor;
  }

  stepGuard(g, dt) {
    const p = this.player, L = this.level;
    const seen = this.canSee(g, GUARD_RANGE, GUARD_HALF);
    if (seen > 0) {
      const before = g.meter;
      g.meter = clamp(g.meter + seen * dt, 0, 1);
      g.lastSeen = { x: p.x, y: p.y }; g.lostFor = 0;
      if (g.meter >= 1 && g.state !== 'chase') {
        g.state = 'chase'; this.timesSeen++; this.alarms++; this.alarmFlash = 0.8; this.emit('alarm');
        this.say('Spotted! Break line of sight and lose them in the dark.');
        for (const o of this.guards) if (o !== g && o.state === 'patrol') { o.state = 'investigate'; o.tx = p.x; o.ty = p.y; }
      } else if (before < 0.35 && g.meter >= 0.35) this.emit('suspect');
    } else {
      g.lostFor += dt;
      if (g.state !== 'chase') g.meter = clamp(g.meter - dt * 0.16, 0, 1);
    }

    const walkTo = (tx, ty, speed) => {
      const d = dist(g.x, g.y, tx, ty);
      if (d < 8) return true;
      g.angle = turnToward(g.angle, Math.atan2(ty - g.y, tx - g.x), 3.4 * dt);
      g.x += Math.cos(g.angle) * Math.min(speed * dt, d);
      g.y += Math.sin(g.angle) * Math.min(speed * dt, d);
      g.stepPhase += dt * 8;
      collide(L, g, 13);
      return dist(g.x, g.y, tx, ty) < 10;
    };

    switch (g.state) {
      case 'patrol': {
        if (g.meter >= 0.35 && seen > 0) { // freeze and stare at the maybe-shape
          g.angle = turnToward(g.angle, Math.atan2(p.y - g.y, p.x - g.x), 2.6 * dt);
          break;
        }
        if (g.wait > 0) { // pause stop: look left, then right
          g.wait -= dt; g.lookPhase += dt;
          g.angle = g.pauseAngle + Math.sin(g.lookPhase * 1.5) * 0.85;
          break;
        }
        const [tx, ty] = g.path[g.wp];
        if (walkTo(tx, ty, g.speed)) {
          g.wp = (g.wp + 1) % g.path.length;
          g.wait = g.pause; g.pauseAngle = g.angle; g.lookPhase = 0;
        }
        break;
      }
      case 'investigate': {
        if (g.meter >= 0.6 && seen > 0) { g.angle = turnToward(g.angle, Math.atan2(p.y - g.y, p.x - g.x), 3 * dt); break; }
        if (walkTo(g.tx, g.ty, g.speed * 1.45)) { g.state = 'search'; g.wait = 2.6; g.lookPhase = 0; }
        break;
      }
      case 'search': {
        g.wait -= dt; g.lookPhase += dt;
        g.angle += Math.sin(g.lookPhase * 2.2) * 2.4 * dt;
        if (g.wait <= 0) { g.state = 'return'; g.meter = Math.min(g.meter, 0.3); }
        break;
      }
      case 'chase': {
        const target = seen > 0 ? p : (g.lastSeen || p);
        walkTo(target.x, target.y, 168);
        if (seen === 0 && g.lostFor > 3.2) { g.state = 'search'; g.wait = 3.4; g.meter = 0.55; g.lookPhase = 0; this.say('They lost your trail. Stay dark.'); }
        break;
      }
      case 'return': {
        let best = 0, bd = 1e9;
        g.path.forEach(([x, y], i) => { const d = dist(g.x, g.y, x, y); if (d < bd) { bd = d; best = i; } });
        if (walkTo(g.path[best][0], g.path[best][1], g.speed * 1.2)) { g.wp = (best + 1) % g.path.length; g.state = 'patrol'; g.wait = 0.4; g.pauseAngle = g.angle; }
        break;
      }
    }
  }

  stepCamera(c, dt) {
    c.angle = c.base + Math.sin(this.time * 2 * Math.PI / c.period) * c.sweep;
    c.cooldown = Math.max(0, c.cooldown - dt);
    if (this.time < this.camBlindUntil || c.cooldown > 0) { c.meter = clamp(c.meter - dt * 0.5, 0, 1); return; }
    const seen = this.canSee(c, CAM_RANGE, CAM_HALF);
    if (seen > 0) {
      c.meter = clamp(c.meter + seen * 0.55 * dt, 0, 1);
      if (c.meter >= 1) {
        c.meter = 0; c.cooldown = 6; this.alarms++; this.alarmFlash = 0.8; this.emit('alarm');
        this.say('A camera made you. Wardens are coming to look.');
        for (const g of this.guards) if (g.state !== 'chase') { g.state = 'investigate'; g.tx = this.player.x; g.ty = this.player.y; g.meter = Math.max(g.meter, 0.4); }
      }
    } else c.meter = clamp(c.meter - dt * 0.25, 0, 1);
  }

  stepLaser(l, dt) {
    const phase = (this.time % l.period) / l.period;
    l.on = phase < l.duty;
    // distance from player to the beam segment
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len2 = dx * dx + dy * dy;
    const t = clamp(((this.player.x - l.x1) * dx + (this.player.y - l.y1) * dy) / len2, 0, 1);
    const near = dist(this.player.x, this.player.y, l.x1 + dx * t, l.y1 + dy * t) < 13;
    if (l.on && near && !l.wasOnPlayer) {
      this.alarms++; this.alarmFlash = 0.8; this.emit('alarm');
      this.say('Tripwire! The alarm knows your name now.');
      for (const g of this.guards) if (g.state !== 'chase') { g.state = 'investigate'; g.tx = this.player.x; g.ty = this.player.y; g.meter = Math.max(g.meter, 0.45); }
    }
    l.wasOnPlayer = near;
  }
}
