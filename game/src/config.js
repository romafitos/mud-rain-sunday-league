// config.js — every feel number in one place.

export const CANVAS_W = 1024;
export const CANVAS_H = 1024;

export const PITCH = { x: 48, y: 252, w: 928, h: 540 };
export const GOAL_W = 14;
export const GOAL_H = 150;
export const GOAL_LINE_MARGIN = 8;

export const DT = 1 / 60;
export const HALF_SECONDS = 180;
export const EXTRA_SECONDS = 60;

export const PLAYER = {
  walkSpeed: 150,
  runSpeed: 235,
  sprintSpeed: 305,
  accel: 900,
  damp: 4.2,
  radius: 13,
  kickPower: 560,
  passPower: 380,
  shootPower: 720,
  tackleRange: 34,
  tackleCooldown: 1.4,
  slideSpeed: 430,
  controlRadius: 26,
  firstTouchBase: 0.92,
};

export const BALL = {
  radius: 8,
  dampDry: 0.55,
  dampMud: 1.15,
  skidBonus: 1.0,
  bounce: 0.42,
  gravity: 980,
  maxSpeed: 900,
  spinCurl: 46,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 11,
  mudDrain: 7,
  runDrain: 2.2,
  recoverIdle: 5.5,
  recoverWalk: 3.0,
  zones: [
    { name: 'FRESH',   min: 60, speed: 1.00, color: '#7ee787' },
    { name: 'BLOWING', min: 30, speed: 0.82, color: '#f0b429' },
    { name: 'SPENT',   min: 0,  speed: 0.62, color: '#e5484d' },
  ],
};

export const RAIN = {
  dry:      { label: 'DRY',      friction: 0.55, grip: 1.00, playerDamp: 1.00, rainDraw: 0,   streakSpeed: 0,    mudGrow: 0.00, next: ['drizzle'],            weight: 1 },
  drizzle:  { label: 'DRIZZLE',  friction: 0.46, grip: 0.94, playerDamp: 1.04, rainDraw: 60,  streakSpeed: 420,  mudGrow: 0.02, next: ['dry', 'downpour'],    weight: 2 },
  downpour: { label: 'DOWNPOUR', friction: 0.34, grip: 0.85, playerDamp: 1.12, rainDraw: 150, streakSpeed: 640,  mudGrow: 0.06, next: ['drizzle', 'storm'],  weight: 3 },
  storm:    { label: 'STORM',    friction: 0.26, grip: 0.74, playerDamp: 1.22, rainDraw: 260, streakSpeed: 880,  mudGrow: 0.10, next: ['downpour', 'dry'],  weight: 2 },
};
export const RAIN_ORDER = ['dry', 'drizzle', 'downpour', 'storm'];
export const WEATHER_CHANGE_MIN = 25;
export const WEATHER_CHANGE_MAX = 55;

export const MUD = {
  count: 9,
  radiusMin: 34,
  radiusMax: 72,
  playerSlow: 0.72,
  touchPenalty: 0.16,
  ballDamp: 1.15,
};

export const KEEPER = {
  lineOffset: 26,
  diveSpeed: 520,
  reach: 46,
  reactionDry: 0.22,
  reactionWet: 0.34,
  saveRadius: 30,
};

export const AI = {
  pressRadius: 320,
  supportRunChance: 0.5,
  passWhenPressed: 0.65,
  shootDistance: 300,
  shootAngle: 0.9,
  decideEvery: 0.25,
  mistakeBase: 0.06,
};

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

export const CROWD = {
  count: 56,
  waveDuration: 2.4,
  chantCooldown: 18,
};

export const STATS = {
  motmWeights: { goal: 3, assist: 2, tackle: 0.4, pass: 0.05, save: 1.2 },
};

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

export const INPUT = {
  keys: {
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    pass: ['Space'], shoot: ['KeyX'], sprint: ['ShiftLeft', 'ShiftRight'],
    tackle: ['KeyC'], pause: ['KeyP'], restart: ['KeyR'], mute: ['KeyM'],
    confirm: ['Enter'],
    help: ['KeyH', 'Escape'], view: ['KeyV'],
  },
};

export const SAVE_KEYS = {
  settings: 'mrsleague.settings.v1',
  tournament: 'mrsleague.cup.v1',
  season: 'mrsleague.season.v1',
};

export const SEASON = {
  name: 'SUNDAY LEAGUE',
  matchdays: 14,
  clubs: 8,
  banYellows: 3,
};

export const CUP = {
  name: 'VILLAGE CUP',
  teams: 4,
  rounds: ['SEMI-FINAL 1', 'SEMI-FINAL 2', 'THE FINAL'],
};

export const SHOTS = ['kickoff', 'goal', 'select', 'fulltime', 'season', 'champions'];

export const CLUBS_COUNT_HINT = '8 CLUBS · 14-MATCHDAY SEASON · LEAGUE TABLE · TOP SCORER · 3-YELLOW BANS · 4 RAIN STATES · PENALTIES · V = TV / WIDE';
