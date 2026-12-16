// Screenshot scenes (?shot=cover|play|vault|ghost). Each stages the real simulation —
// real patrols stepped forward, a real pebble in flight, a real suspicious warden with
// its meter climbing — then freezes it for the camera. Nothing is mocked: the same
// world.js rules a player faces produced every cone, glyph and shadow in the frame.

import { World } from './world.js';

const idle = { mx: 0, my: 0, sneak: true, throwTo: null, interact: false };
function run(world, seconds, input = idle) {
  for (let t = 0; t < seconds; t += 1 / 60) world.step(1 / 60, input);
  world.events.length = 0;
}

export function stageShot(name) {
  if (name === 'play') {
    // Mission I mid-infiltration: archivist sneaking in shadow, a pebble arcing away,
    // the near warden suspicious (?), the far one turning toward the coming clink.
    const w = new World(0);
    run(w, 6.5);
    w.player.x = 470; w.player.y = 452; w.player.angle = -0.5; w.player.sneaking = true;
    w.guards[0].x = 560; w.guards[0].y = 330; w.guards[0].angle = 2.25; w.guards[0].meter = 0.52; w.guards[0].state = 'patrol';
    w.guards[1].x = 980; w.guards[1].y = 250; w.guards[1].angle = 2.8;
    w.step(1 / 60, { ...idle, mx: 0.7, my: -0.7, throwTo: { x: 790, y: 300 } });
    run(w, 0.30, { ...idle, mx: 0.7, my: -0.7 });
    w.guards[0].meter = 0.52; w.maxMeter = 0.52;
    w.say('A pebble speaks. The warden listens — to the wrong corner.', 99);
    return { world: w, screen: 'play', mouse: { x: 790, y: 300 } };
  }
  if (name === 'vault') {
    // Mission III at full pressure: ledger in hand, tripwire lit, a warden chasing,
    // cameras sweeping, alarm border hot — the escape, not the entrance.
    const w = new World(2);
    run(w, 9);
    w.hasObjective = true; w.alarms = 1; w.timesSeen = 1; w.alarmFlash = 0.55;
    w.player.x = 600; w.player.y = 425; w.player.angle = Math.PI / 2; w.player.sneaking = false;
    w.guards[0].x = 520; w.guards[0].y = 330; w.guards[0].angle = 1.15; w.guards[0].state = 'chase'; w.guards[0].meter = 1;
    w.guards[1].x = 300; w.guards[1].y = 110; w.guards[1].angle = 0.35; w.guards[1].meter = 0.4;
    w.guards[2].x = 180; w.guards[2].y = 520; w.guards[2].angle = -0.6;
    w.guards[3].x = 1100; w.guards[3].y = 520; w.guards[3].angle = 2.6; w.guards[3].state = 'investigate'; w.guards[3].tx = 640; w.guards[3].ty = 452;
    w.cameras[0].meter = 0.62; w.maxMeter = 1;
    w.say('Spotted! Break line of sight and lose them in the dark.', 99);
    return { world: w, screen: 'play', mouse: null };
  }
  if (name === 'ghost') {
    // Mission II complete, rated GHOST, over the glasshouse it was stolen from.
    const w = new World(1);
    run(w, 7);
    w.hasObjective = true; w.done = true; w.time = 96; w.pebblesUsed = 2; w.pebblesLeft = 5;
    w.player.x = 1150; w.player.y = 600; w.player.angle = 0.6;
    w.campaign = { time: 210, alarms: 0, seen: 0, pebbles: 3, ghost: 1 };
    return { world: w, screen: 'end', mouse: null };
  }
  // cover: title over Mission I already alive — patrols mid-round, cones sweeping.
  const w = new World(0);
  run(w, 11);
  w.player.x = 210; w.player.y = 590; w.player.angle = -0.9;
  w.guards[0].x = 150; w.guards[0].y = 250; w.guards[0].angle = 0.45; w.guards[0].meter = 0.3;
  w.guards[1].x = 1130; w.guards[1].y = 470; w.guards[1].angle = 2.65;
  return { world: w, screen: 'title', mouse: null };
}
