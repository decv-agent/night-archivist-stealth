// The Night Archivist — a complete stealth game in three missions.
// You are the archivist who steals ledgers back from the archive that erased them.
// Each mission: cross a lantern-lit room of patrolling wardens (vision cones clipped
// by cover, ? suspicion, ! chase), cameras that call the wardens, blinking tripwires
// and shadow corners; steal the ledger with E; reach the exit unseen for a GHOST
// rating. Sneak with Shift (slow, quiet, dim), run loud, throw pebbles with the mouse
// to pull wardens off their rounds, hack terminals to blind cameras for 20 seconds.
// Fixed-timestep simulation, canvas rendering, synthesised WebAudio, no assets, no
// network: open index.html and play.

import { World } from './world.js';
import { drawWorld, drawHUD, drawTitle, drawEnd, drawPause } from './render.js';
import { Audio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const audio = new Audio();

let world = new World(0);
let screen = 'title'; // title | play | pause | end
let mouse = null, throwQueued = null, interactQueued = false;
let ripple = null, lastStepSound = 0;
const keys = new Set();
const view = { screen, mouse, ripple, now: 0 };

if (params.has('shot')) {
  const staged = stageShot(params.get('shot'));
  world = staged.world; screen = staged.screen; mouse = staged.mouse;
  view.screen = screen; view.mouse = mouse; view.now = 2.4;
  drawWorld(ctx, world, view);
  if (screen === 'title') drawTitle(ctx, world, view);
  else if (screen === 'end') { drawHUD(ctx, world, view); drawEnd(ctx, world, view); }
  else drawHUD(ctx, world, view);
  document.title = 'shot-ready';
} else {
  requestAnimationFrame(frame);
}

function startLevel(i, keepCampaign) {
  const campaign = world.campaign;
  world.load(i);
  if (keepCampaign) world.campaign = campaign;
  else world.campaign = { time: 0, alarms: 0, seen: 0, pebbles: 0, ghost: 0 };
  screen = 'play';
  world.say(world.level.brief, 4.5);
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  view.now = now / 1000; view.screen = screen; view.mouse = mouse; view.ripple = ripple;
  if (ripple) { ripple.t += dt * 1.6; if (ripple.t >= 1) ripple = null; }

  if (screen === 'play') {
    acc += dt;
    const step = 1 / 120;
    while (acc >= step) {
      acc -= step;
      const input = {
        mx: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
        my: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
        sneak: keys.has('shift'),
        throwTo: throwQueued, interact: interactQueued,
      };
      throwQueued = null; interactQueued = false;
      const hadPebble = !!world.pebble;
      world.step(step, input);
      if (hadPebble && !world.pebble) ripple = { x: world.player.x, y: world.player.y, t: 0 };
      for (const e of world.events.splice(0)) {
        audio.play(e);
        if (e === 'clink' && world.pebble === null) { /* ripple set from landing below */ }
      }
      if (world.done || world.caught) { screen = 'end'; break; }
    }
    // footstep ticks at the cadence the wardens hear
    if (world.player.moving && now - lastStepSound > (world.player.sneaking ? 430 : 270)) {
      lastStepSound = now;
      audio.play(world.player.sneaking ? 'sneakStep' : 'step');
    }
  } else if (screen === 'title') {
    // the room lives behind the title: wardens keep their rounds
    world.step(Math.min(dt, 1 / 30), { mx: 0, my: 0, sneak: true, throwTo: null, interact: false });
    world.events.length = 0;
    if (world.caught) world.load(world.levelIndex);
  }

  drawWorld(ctx, world, view);
  if (screen === 'title') drawTitle(ctx, world, view);
  else {
    drawHUD(ctx, world, view);
    if (screen === 'pause') drawPause(ctx);
    if (screen === 'end') drawEnd(ctx, world, view);
  }
}

addEventListener('keydown', (e) => {
  audio.ensure();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k === ' ' ? 'space' : k);
  if (k === 'm') { audio.muted = !audio.muted; world.say(audio.muted ? 'Sound off.' : 'Sound on.', 1.6); }
  if (screen === 'title') {
    if (k === '1' || k === '2' || k === '3') { world.load(Number(k) - 1); }
    if (k === 'enter' || k === ' ') startLevel(world.levelIndex, false);
  } else if (screen === 'play') {
    if (k === 'p' || k === 'escape') screen = 'pause';
    if (k === 'r') startLevel(world.levelIndex, true);
    if (k === 'e') interactQueued = true;
    if (k === ' ' && mouse) throwQueued = mouse;
  } else if (screen === 'pause') {
    if (k === 'p' || k === 'escape' || k === 'enter') screen = 'play';
    if (k === 'r') startLevel(world.levelIndex, true);
  } else if (screen === 'end') {
    if (k === 'r') startLevel(world.levelIndex, true);
    if (k === 'enter' || k === ' ') {
      if (world.caught) startLevel(world.levelIndex, true);
      else if (world.levelIndex < 2) startLevel(world.levelIndex + 1, true);
      else { world = new World(0); screen = 'title'; }
    }
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase() === ' ' ? 'space' : e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height };
});
canvas.addEventListener('mousedown', () => {
  audio.ensure();
  if (screen === 'play' && mouse) throwQueued = mouse;
  else if (screen === 'title') startLevel(world.levelIndex, false);
});
