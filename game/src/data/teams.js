// data/teams.js — the 8 fictional village clubs. Own names, own kits,
// own ratings. No commercial club or player names anywhere in this game.
// Ratings drive AI speed / pass accuracy / keeper reaction slightly.

export const CLUBS = [
  {
    id: 'mudlarks', name: 'Mudlark Rovers', short: 'MUD', village: 'Mudlark Fen',
    home: '#7a4a21', away: '#f2e6c9', trim: '#ffd23f',
    attack: 78, defence: 72, stamina: 80, keeper: 74,
    motto: 'Boots muddy, hearts clean.',
    formation: '2-2-2',
  },
  {
    id: 'puddle', name: 'Puddlewick Athletic', short: 'PUD', village: 'Puddlewick',
    home: '#1d5c8a', away: '#e8f4ff', trim: '#ffffff',
    attack: 74, defence: 78, stamina: 76, keeper: 80,
    motto: 'We never dry out.',
    formation: '2-2-2',
  },
  {
    id: 'bog', name: 'Bogside United', short: 'BOG', village: 'Bogside',
    home: '#3d6b2f', away: '#f7f3e3', trim: '#ff9f1c',
    attack: 71, defence: 81, stamina: 84, keeper: 77,
    motto: 'The bog keeps what it takes.',
    formation: '2-2-2',
  },
  {
    id: 'drizzle', name: 'Drizzle Town FC', short: 'DRZ', village: 'Drizzle Town',
    home: '#5b4a8a', away: '#efe9ff', trim: '#7ee787',
    attack: 82, defence: 68, stamina: 72, keeper: 70,
    motto: 'Rain or shine, we attack.',
    formation: '2-2-2',
  },
  {
    id: 'squelch', name: 'Squelchfield Rovers', short: 'SQF', village: 'Squelchfield',
    home: '#8a2f2f', away: '#ffe9e9', trim: '#ffd23f',
    attack: 76, defence: 75, stamina: 78, keeper: 76,
    motto: 'Every step squelches.',
    formation: '2-2-2',
  },
  {
    id: 'ferry', name: 'Ferry Lane Albion', short: 'FER', village: 'Ferry Lane',
    home: '#0f766e', away: '#e0f7f4', trim: '#ffffff',
    attack: 70, defence: 83, stamina: 79, keeper: 84,
    motto: 'Nobody crosses the lane.',
    formation: '2-2-2',
  },
  {
    id: 'thistle', name: 'Thistledown Wanderers', short: 'THI', village: 'Thistledown',
    home: '#b8860b', away: '#fff7d6', trim: '#2f4a1d',
    attack: 80, defence: 70, stamina: 74, keeper: 72,
    motto: 'Soft on the eye, hard in the tackle.',
    formation: '2-2-2',
  },
  {
    id: 'rookery', name: 'Rookery End FC', short: 'ROO', village: 'Rookery End',
    home: '#333333', away: '#f2f2f2', trim: '#ff6b6b',
    attack: 73, defence: 77, stamina: 82, keeper: 79,
    motto: 'The rooks watch. The rooks remember.',
    formation: '2-2-2',
  },
];

export function clubById(id) {
  return CLUBS.find((c) => c.id === id) || CLUBS[0];
}

// Overall rating shown on the select screen (average of the four).
export function clubRating(club) {
  return Math.round((club.attack + club.defence + club.stamina + club.keeper) / 4);
}

// A club's kit as two colours (shirt + shorts) for the pitch render.
export function clubKit(club) {
  return { shirt: club.home, shorts: club.away, trim: club.trim };
}

// Pick an opponent unlike the player's club (different village, close rating).
export function pickRival(playerClub, rng) {
  const pool = CLUBS.filter((c) => c.id !== playerClub.id)
    .sort((a, b) => Math.abs(clubRating(a) - clubRating(playerClub))
      - Math.abs(clubRating(b) - clubRating(playerClub)));
  return rng.pick(pool.slice(0, 3));
}

// The 4-team Village Cup draw: the player's club + 3 rivals, shuffled.
export function cupDraw(playerClub, rng) {
  const rivals = rng.shuffle(CLUBS.filter((c) => c.id !== playerClub.id)).slice(0, 3);
  return rng.shuffle([playerClub, ...rivals]);
}
