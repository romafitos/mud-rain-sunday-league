// config.js — every feel number in one place.
// MUD & RAIN SUNDAY LEAGUE: weather is the opponent. Rain changes the ball,
// mud slows the legs, stamina is the resource that decides late goals.

export const CANVAS_W = 1024;
export const CANVAS_H = 1024;

// Pitch rectangle inside the square canvas (crowd bands above / below).
export const PITCH = { x: 48, y: 252, w: 928, h: 540 };
export const GOAL_W = 14;          // goal mouth depth drawn outside the pitch
export const GOAL_H = 150;         // goal mouth height
export const GOAL_LINE_MARGIN = 8;

// Fixed timestep.
export const DT = 1 / 60;
export const HALF_SECONDS = 180;   // 2 x 3-minute halves (arcade clock)
export const EXTRA_SECONDS = 60;   // golden-goal extra time, 1 minute

// Player movement (px / s at full stamina, dry pitch).
export const PLAYER = {
  walkSpeed: 150,
  runSpeed: 235,
  sprintSpeed: 305,
  accel: 900,
  damp: 4.2,            // ground damping when no input
  radius: 13,
  kickPower: 560,       // max pass / shot impulse
  passPower: 380,
  shootPower: 720,
  tackleRange: 34,
  tackleCooldown: 1.4,
  slideSpeed: 430,
  controlRadius: 26,    // trap the ball inside this radius
  firstTouchBase: 0.92, // chance a clean trap sticks (dry, fresh)
};

// Ball.
export const BALL = {
  radius: 8,
  dampDry: 0.55,        // per-second velocity damping on grass
  dampMud: 1.15,        // extra damping while rolling over a mud patch
  skidBonus: 1.0,       // wet ball keeps speed: multiplier on damp (lower = skids)
  bounce: 0.42,
  gravity: 980,         // lofted ball vertical accel (px / s^2)
  maxSpeed: 900,
  spinCurl: 46,         // px / s^2 sideways accel per unit spin
};

// Stamina: 0..100. Three zones the HUD shows with a bar.
export const STAMINA = {
  max: 100,
  sprintDrain: 11,      // per second while sprinting
  mudDrain: 7,          // per second while running through mud
  runDrain: 2.2,
  recoverIdle: 5.5,     // per second standing still
  recoverWalk: 3.0,
  zones: [
    { name: 'FRESH',   min: 60, speed: 1.00, color: '#7ee787' },
    { name: 'BLOWING', min: 30, speed: 0.82, color: '#f0b429' },
    { name: 'SPENT',   min: 0,  speed: 0.62, color: '#e5484d' },
  ],
};

// Rain states. Each state owns its own friction / grip table — the twist.
// friction: lower = ball skids farther. grip: lower = worse first touch.
// playerDamp: higher = legs heavier (mud underfoot). rainDraw: streak density.
export const RAIN = {
  dry:      { label: 'DRY',      friction: 0.55, grip: 1.00, playerDamp: 1.00, rainDraw: 0,   streakSpeed: 0,    mudGrow: 0.00, next: ['drizzle'],            weight: 1 },
  drizzle:  { label: 'DRIZZLE',  friction: 0.46, grip: 0.94, playerDamp: 1.04, rainDraw: 60,  streakSpeed: 420,  mudGrow: 0.02, next: ['dry', 'downpour'],    weight: 2 },
  downpour: { label: 'DOWNPOUR', friction: 0.34, grip: 0.85, playerDamp: 1.12, rainDraw: 150, streakSpeed: 640,  mudGrow: 0.06, next: ['drizzle', 'storm'],  weight: 3 },
  storm:    { label: 'STORM',    friction: 0.26, grip: 0.74, playerDamp: 1.22, rainDraw: 260, streakSpeed: 880,  mudGrow: 0.10, next: ['downpour', 'dry'],  weight: 2 },
};
export const RAIN_ORDER = ['dry', 'drizzle', 'downpour', 'storm'];
export const WEATHER_CHANGE_MIN = 25; // seconds between possible weather shifts
export const WEATHER_CHANGE_MAX = 55;

// Mud patches: circles on the pitch that slow players and kill first touch.
export const MUD = {
  count: 9,
  radiusMin: 34,
  radiusMax: 72,
  playerSlow: 0.72,     // speed multiplier inside a patch
  touchPenalty: 0.16,   // first-touch chance lost inside a patch
  ballDamp: 1.15,
};

// Goalkeeper.
export const KEEPER = {
  lineOffset: 26,       // how far off the line the keeper stands
  diveSpeed: 520,
  reach: 46,
  reactionDry: 0.22,    // seconds before the keeper reacts to a shot
  reactionWet: 0.34,    // wet ball is harder to read
  saveRadius: 30,
};

// AI.
export const AI = {
  pressRadius: 320,     // nearest outfield player presses inside this
  supportRunChance: 0.5,
  passWhenPressed: 0.65,
  shootDistance: 300,   // shoot when inside this distance to goal
  shootAngle: 0.9,      // cosine of angle to goal centre
  decideEvery: 0.25,    // seconds between AI decisions
  mistakeBase: 0.06,    // base chance an AI pass is mis-hit
};

// Set plays: 12 named routines (corners, free kicks, throw-ins, kick-offs).
export const SET_PLAYS = [
  { id: 'ck-near',   kind: 'corner',   name: 'NEAR-POST FLICK',   desc: 'Whip it low to the near post, flick on.' },
  { id: 'ck-far',    kind: 'corner',   name: 'FAR-POST TOWER',    desc: 'High to the far post for the big lad.' },
  { id: 'ck-short',  kind: 'corner',   name: 'SHORT CORNER',      desc: 'Play it short, then cross from the edge.' },
  { id: 'fk-dip',    kind: 'freekick', name: 'DIP OVER THE WALL', desc: 'Lift it over the wall, dip under the bar.' },
  { id: 'fk-low',    kind: 'freekick', name: 'LOW DRILLER',       desc: 'Drill it low around the wall.' },
  { id: 'fk-layoff', kind: 'freekick', name: 'LAY-OFF BLAST',     desc: 'Roll it sideways, hit it first time.' },
  { id: 'ti-long',   kind: 'throwin',  name: 'LONG THROW',        desc: 'Hurl it into the mixer.' },
  { id: 'ti-quick',  kind: 'throwin',  name: 'QUICK THROW',       desc: 'Throw fast before they set up.' },
  { id: 'ti-back',   kind: 'throwin',  name: 'SAFE BACK PASS',    desc: 'Back to the full-back, keep the ball.' },
  { id: 'ko-split',  kind: 'kickoff',  name: 'SPLIT STRIKERS',    desc: 'Kick off, split wide, stretch them.' },
  { id: 'ko-long',   kind: 'kickoff',  name: 'LONG BALL GAMBLE',  desc: 'Kick off straight up the pitch.' },
  { id: 'ko-keep',   kind: 'kickoff',  name: 'KEEP-BALL START',   desc: 'Kick off, pass back, settle in.' },
];

// Crowd.
export const CROWD = {
  count: 56,
  waveDuration: 2.4,    // seconds of wave after a goal
  chantCooldown: 18,
};

// Scoring / stats.
export const STATS = {
  motmWeights: { goal: 3, assist: 2, tackle: 0.4, pass: 0.05, save: 1.2 },
};

// Colours.
export const COLORS = {
  grassLight: '#3f8f3a',
  grassDark: '#357a31',
  grassWet: '#2c6b2e',
  line: '#eef3e4',
  mud: '#6b4a2b',
  mudDark: '#54371f',
  sky: '#1c2b1a',
  board: '#101a10',
  boardEdge: '#3c5a3a',
  text: '#f2f5ea',
  textDim: '#b9c8ae',
  accent: '#ffd23f',
};

// Touch / mouse.
export const INPUT = {
  keys: {
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    pass: ['Space'], shoot: ['KeyX'], sprint: ['ShiftLeft', 'ShiftRight'],
    tackle: ['KeyC'], pause: ['KeyP'], restart: ['KeyR'], mute: ['KeyM'],
    confirm: ['Enter'],
    help: ['KeyH', 'Escape'],
  },
};

// Storage keys (localStorage, try/catch fallback inside screens.js).
export const SAVE_KEYS = {
  settings: 'mrsleague.settings.v1',
  tournament: 'mrsleague.cup.v1',
};

// Tournament: 4-team village cup = semi x2 + final = 3 matches.
export const CUP = {
  name: 'VILLAGE CUP',
  teams: 4,
  rounds: ['SEMI-FINAL 1', 'SEMI-FINAL 2', 'THE FINAL'],
};

// Deterministic shot states (for screenshots, ?shot=...).
export const SHOTS = ['kickoff', 'goal', 'select', 'fulltime'];
