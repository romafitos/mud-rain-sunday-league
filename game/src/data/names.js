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

// Build 7 invented player names for a club (no repeats in the squad).
export function squadNames(rng) {
  const firsts = rng.shuffle(FIRST_NAMES);
  const lasts = rng.shuffle(LAST_NAMES);
  const names = [];
  for (let i = 0; i < 7; i++) {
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
