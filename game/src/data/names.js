// data/names.js — player-name pools, chants and commentary lines.
// All names are invented village names. No real players anywhere.

export const FIRST_NAMES = [
  'Alfie', 'Bert', 'Clem', 'Dora', 'Edie', 'Fergus', 'Gwen', 'Hob',
  'Ivo', 'Jem', 'Kit', 'Lena', 'Moss', 'Ned', 'Ottie', 'Pip',
  'Rosa', 'Stan', 'Tilly', 'Walt', 'Yara', 'Zeke', 'Mabel', 'Rory',
  'Sable', 'Tamsin', 'Uther', 'Vera', 'Wilf', 'Xanthe', 'Yusuf', 'Bram',
];

export const LAST_NAMES = [
  'Muddiman', 'Puddifoot', 'Boggs', 'Drizzle', 'Squelch', 'Ferrier',
  'Thistle', 'Rook', 'Barrow', 'Fenwick', 'Holloway', 'Marsh',
  'Ploughman', 'Rainbird', 'Slater', 'Thatcher', 'Wick', 'Yardley',
  'Cobble', 'Ditch', 'Furrow', 'Gallow', 'Hedge', 'Kettle',
  'Loam', 'Mallow', 'Nettle', 'Osier', 'Peat', 'Quill', 'Reed', 'Sedge',
];

// Build 10 invented player names for a club: 7 starters + 3 subs.
export function squadNames(rng) {
  const firsts = rng.shuffle(FIRST_NAMES);
  const lasts = rng.shuffle(LAST_NAMES);
  const names = [];
  for (let i = 0; i < 10; i++) {
    names.push(`${firsts[i]} ${lasts[i]}`);
  }
  return names;
}

// Shirt numbers per role: GK 1, DF 2-3, MF 4-5, FW 9-10.
export const SHIRT_NUMBERS = [1, 2, 3, 4, 5, 9, 10];

export const GOAL_LINES = [
  'GOAL! The mud could not stop that one!',
  'GOAL! Straight through the puddle and in!',
  'GOAL! The keeper slipped and the net rippled!',
  'GOAL! A Sunday-league classic!',
  'GOAL! The rain applauds from above!',
  'GOAL! That one will be talked about at the pub!',
];

export const SAVE_LINES = [
  'What a save! The keeper plucks it out of the rain!',
  'Saved! Safe hands in the storm!',
  'The keeper tips it round the post!',
];

export const WEATHER_LINES = {
  dry: 'The rain has stopped — the pitch will dry, slowly.',
  drizzle: 'A fine drizzle settles over the village pitch.',
  downpour: 'The heavens open! The ball will skid now!',
  storm: 'A STORM rolls in — hold on to your hats and your first touch!',
};

export const FULLTIME_LINES = [
  'Full time in the mud. What a Sunday.',
  'The whistle goes. Boots caked, hearts full.',
  'That is that. The village will talk about this one.',
];

export const TIPS = [
  'TIP: a wet ball skids farther — pass earlier in the rain.',
  'TIP: mud patches drain stamina fast. Sprint around them.',
  'TIP: a tired player (SPENT) loses pace and first touch.',
  'TIP: charge a shot with X, release to curl it.',
  'TIP: the nearest player presses; the rest hold shape.',
  'TIP: lofted passes (hold SPACE) beat the mud.',
  'TIP: slide with C, but miss and you are out of the play.',
  'TIP: golden goal in extra time — next goal wins.',
];

// Commentary pools (commentary.js picks from these as the match unfolds).
export const COMMENTARY_KICKOFF = [
  'And we are off! The pitch is heavy, the crowd is loud, the rain is falling.',
  'Kick-off in the mud! Both teams know the weather will have its say.',
  'The referee blows, the ball rolls — and already it is skidding.',
  'Sunday league, village pitch, rain in the air. This is the good stuff.',
];

export const COMMENTARY_GOAL = [
  'GOAL! {SCORER} finds the net — {SCORE}!',
  '{SCORER} scores! The mud could not stop that one — {SCORE}!',
  'It is in! {SCORER} wheels away — {SCORE}!',
  'GOAL! The crowd erupts, the rain keeps falling — {SCORE}!',
];

export const COMMENTARY_SAVE = [
  'What a save! The keeper plucks it out of the rain!',
  'Saved! Safe hands in the storm!',
  'The keeper tips it round the post — the crowd gasps!',
  'Denied! The keeper reads it like a weather forecast!',
];

export const COMMENTARY_TIRED = [
  '{NAME} is blowing hard — the mud is winning that battle.',
  '{NAME} looks spent. The rain does not care about tired legs.',
  'Tired legs out there: {NAME} needs a breather, or a miracle.',
];

export const COMMENTARY_DOMINANT = [
  '{CLUB} are owning the ball — the other side cannot get near it.',
  'All {CLUB} at the moment. The mud belongs to them today.',
  '{CLUB} keep the ball like it owes them money.',
];

export const COMMENTARY_WEATHER = [
  'The weather turns: {RAIN} now. Adjust your boots, adjust your passes.',
  'Rain check: it is {RAIN} out there. The ball will skid — be ready.',
  'Look at the sky — {RAIN}. This match just changed shape.',
];

export const COMMENTARY_SETPLAY = [
  'Set piece: {PLAY}. The box is crowded, the rain is falling.',
  'Here comes {PLAY} — everyone up, everyone muddy.',
  '{PLAY} on the way. The keeper is shouting at his wall.',
];

export const COMMENTARY_GENERIC = [
  'The crowd chants on, rain or shine.',
  'A loose ball in the mud — everyone wants it, nobody owns it.',
  'The ball skids, a defender slips, the crowd loves it.',
  'Sunday football: equal parts skill and weather.',
  'Someone in the crowd is shouting tactical advice. It is ignored.',
  'The pitch gets heavier with every minute. So do the legs.',
];
