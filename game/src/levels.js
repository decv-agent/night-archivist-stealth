// The three missions of The Night Archivist, as data. Coordinates are pixels on the
// 1280x720 stage. Walls are cover: they block movement and every line of sight (guard
// vision cones, camera cones), so a bookshelf is a place to break a gaze, not decoration.
// Shadow zones are moonless corners where detection fills at a third of the rate; lamp
// pools do the opposite. Guards walk waypoint patrols and pause to look around at some
// stops; cameras sweep a cone back and forth; laser tripwires blink on a timer and raise
// the alarm if crossed while lit. Each mission: steal the named ledger, then reach the
// exit door unseen. A terminal, where present, blinds every camera for 20 seconds.

export const W = 1280, H = 720;

const shelf = (x, y, w, h) => ({ x, y, w, h, kind: 'shelf' });
const crate = (x, y, w, h) => ({ x, y, w, h, kind: 'crate' });
const desk  = (x, y, w, h) => ({ x, y, w, h, kind: 'desk' });
const plant = (x, y, w, h) => ({ x, y, w, h, kind: 'planter' });
const pillar= (x, y) => ({ x, y, w: 44, h: 44, kind: 'pillar' });
const shadow= (x, y, w, h) => ({ x, y, w, h });
const lamp  = (x, y, r) => ({ x, y, r });

export const LEVELS = [
  {
    name: 'Mission I — The Reading Room',
    brief: 'Lift the Harbour Ledger from the east lectern. Two wardens, one camera.',
    objectiveName: 'Harbour Ledger',
    theme: { floor: '#2b3049', floorAlt: '#262b42', rug: '#5b2e3e', rugEdge: '#c9a45c', wall: '#171b2e' },
    start: { x: 90, y: 620 },
    objective: { x: 1140, y: 120 },
    exit: { x: 90, y: 96 },
    terminal: null,
    walls: [
      shelf(300, 150, 240, 42), shelf(300, 330, 240, 42), shelf(300, 510, 240, 42),
      shelf(740, 150, 240, 42), shelf(740, 330, 240, 42), shelf(740, 510, 240, 42),
      desk(585, 300, 110, 60), crate(150, 330, 64, 64), crate(1066, 470, 64, 64),
      plant(585, 90, 110, 40), plant(585, 590, 110, 40), pillar(618, 470),
    ],
    shadows: [shadow(40, 540, 200, 140), shadow(1040, 40, 200, 90), shadow(560, 380, 160, 80), shadow(40, 40, 90, 200)],
    lamps: [lamp(420, 250, 150), lamp(860, 250, 150), lamp(640, 640, 140), lamp(1140, 120, 110)],
    guards: [
      { path: [[420, 250], [860, 250], [860, 440], [420, 440]], speed: 62, pause: 1.6 },
      { path: [[1100, 600], [700, 600], [700, 90], [1100, 90]], speed: 56, pause: 2.0 },
    ],
    cameras: [{ x: 640, y: 44, base: Math.PI / 2, sweep: 0.85, period: 7 }],
    lasers: [],
    pebbles: 6,
  },
  {
    name: 'Mission II — The Glasshouse Stacks',
    brief: 'The Botanical Index sleeps among the planters. Three wardens, two cameras, one tripwire.',
    objectiveName: 'Botanical Index',
    theme: { floor: '#22382f', floorAlt: '#1e3229', rug: '#274b3a', rugEdge: '#d8c27a', wall: '#12211a' },
    start: { x: 90, y: 110 },
    objective: { x: 640, y: 360 },
    exit: { x: 1180, y: 620 },
    terminal: { x: 150, y: 620 },
    walls: [
      plant(260, 140, 220, 46), plant(800, 140, 220, 46), plant(260, 534, 220, 46), plant(800, 534, 220, 46),
      shelf(150, 300, 42, 180), shelf(1088, 240, 42, 180), crate(430, 300, 70, 70), crate(780, 350, 70, 70),
      desk(560, 120, 160, 46), desk(560, 554, 160, 46), pillar(618, 250), pillar(618, 426),
      crate(300, 620, 56, 56), crate(924, 44, 56, 56),
    ],
    shadows: [shadow(40, 40, 180, 120), shadow(1060, 560, 180, 120), shadow(500, 300, 280, 120), shadow(40, 560, 180, 120)],
    lamps: [lamp(640, 360, 130), lamp(370, 360, 140), lamp(910, 360, 140), lamp(640, 90, 120)],
    guards: [
      { path: [[370, 250], [910, 250], [910, 470], [370, 470]], speed: 66, pause: 1.4 },
      { path: [[180, 620], [180, 200], [520, 200]], speed: 60, pause: 1.8 },
      { path: [[1100, 110], [1100, 520], [760, 520]], speed: 60, pause: 1.8 },
    ],
    cameras: [
      { x: 44, y: 360, base: 0, sweep: 0.8, period: 6 },
      { x: 1236, y: 360, base: Math.PI, sweep: 0.8, period: 8 },
    ],
    lasers: [{ x1: 640, y1: 196, x2: 640, y2: 250, period: 4, duty: 0.62 }],
    pebbles: 7,
  },
  {
    name: 'Mission III — The Vault of Tides',
    brief: 'The Tidebound Codex, behind glass and wire. Four wardens. Leave no ripple.',
    objectiveName: 'Tidebound Codex',
    theme: { floor: '#2e2440', floorAlt: '#281f38', rug: '#3d2a5e', rugEdge: '#e3c878', wall: '#191126' },
    start: { x: 640, y: 650 },
    objective: { x: 640, y: 92 },
    exit: { x: 90, y: 650 },
    terminal: { x: 1180, y: 650 },
    walls: [
      shelf(200, 150, 300, 42), shelf(780, 150, 300, 42), shelf(200, 360, 300, 42), shelf(780, 360, 300, 42),
      shelf(200, 570, 42, 110), shelf(1038, 570, 42, 110), desk(545, 300, 190, 56), crate(120, 270, 64, 64),
      crate(1096, 270, 64, 64), pillar(618, 180), pillar(350, 470), pillar(886, 470), plant(545, 470, 190, 42),
    ],
    shadows: [shadow(40, 40, 220, 90), shadow(1020, 40, 220, 90), shadow(500, 560, 280, 120), shadow(40, 560, 140, 120), shadow(1100, 560, 140, 120)],
    lamps: [lamp(640, 92, 120), lamp(350, 255, 140), lamp(930, 255, 140), lamp(640, 420, 140), lamp(180, 650, 110)],
    guards: [
      { path: [[350, 255], [930, 255], [930, 465], [350, 465]], speed: 70, pause: 1.2 },
      { path: [[140, 110], [1140, 110]], speed: 64, pause: 2.2 },
      { path: [[140, 640], [140, 430], [560, 430]], speed: 62, pause: 1.5 },
      { path: [[1140, 640], [1140, 430], [720, 430]], speed: 62, pause: 1.5 },
    ],
    cameras: [
      { x: 640, y: 40, base: Math.PI / 2, sweep: 0.7, period: 6 },
      { x: 44, y: 44, base: Math.PI / 4, sweep: 0.6, period: 7 },
      { x: 1236, y: 44, base: 3 * Math.PI / 4, sweep: 0.6, period: 7 },
    ],
    lasers: [
      { x1: 545, y1: 222, x2: 735, y2: 222, period: 3.6, duty: 0.6 },
      { x1: 500, y1: 512, x2: 780, y2: 512, period: 4.4, duty: 0.58 },
    ],
    pebbles: 8,
  },
];
