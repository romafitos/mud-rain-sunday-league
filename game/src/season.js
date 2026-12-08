// season.js — the 14-matchday Sunday League season: round-robin
// fixtures (home + away vs each of the 7 rivals), the league table
// with real tie-breakers, simulated results for the fixtures you
// do not play, the top-scorer race, and yellow-card accumulation
// (3 yellows = banned for the next matchday).

import { CLUBS, clubById, clubRating } from './data/teams.js';
import { createRng, hashSeed } from './rng.js';
import { squadNames, SHIRT_NUMBERS } from './data/names.min.js';

export const SEASON_MATCHDAYS = 14;
export const SEASON_CLUBS = 8;
export const BAN_YELLOWS = 3;

// One stable squad of 10 names per club for the whole season, so a
// #9 stays the same #9 (and the same scorer) from MD 1 to MD 14.
export function seasonSquads(seed) {
  const out = {};
  for (const club of CLUBS) {
    out[club.id] = squadNames(createRng(hashSeed(club.id) + seed));
  }
  return out;
}

export function squadIndexForNumber(number) {
  const i = SHIRT_NUMBERS.indexOf(number);
  if (i >= 0) return i;
  return { 12: 7, 14: 8, 15: 9 }[number] ?? 0;
}

export function squadNameFor(season, clubId, number) {
  const names = season.squads[clubId];
  if (!names) return `#${number}`;
  return names[squadIndexForNumber(number)] || `#${number}`;
}

// Circle-method round robin: 7 rounds, each club meets each other
// once; rounds 8-14 mirror rounds 1-7 with home/away swapped.
export function buildSeasonFixtures() {
  const ids = CLUBS.map((c) => c.id);
  const fixed = ids[0];
  let rot = ids.slice(1);
  const legs = [];
  for (let r = 0; r < 7; r++) {
    const pairs = [[fixed, rot[0]], [rot[1], rot[6]], [rot[2], rot[5]], [rot[3], rot[4]]];
    legs.push(pairs.map(([a, b], i) => ({
      round: r + 1,
      homeId: (r + i) % 2 === 0 ? a : b,
      awayId: (r + i) % 2 === 0 ? b : a,
    })));
    rot = [rot[6], rot[0], rot[1], rot[2], rot[3], rot[4], rot[5]];
  }
  const rounds = [];
  for (let r = 0; r < 7; r++) rounds.push(legs[r]);
  for (let r = 0; r < 7; r++) {
    rounds.push(legs[r].map((f) => ({ round: r + 8, homeId: f.awayId, awayId: f.homeId })));
  }
  const fixtures = [];
  for (const round of rounds) {
    for (const f of round) {
      fixtures.push({ ...f, homeGoals: null, awayGoals: null, played: false, isPlayer: false });
    }
  }
  return fixtures;
}

export function createSeason(playerClubId, seed) {
  const season = {
    seed,
    playerClub: playerClubId,
    matchday: 1,
    fixtures: buildSeasonFixtures(),
    squads: seasonSquads(seed),
    scorers: {},
    cards: {},
    bans: {},
    champion: null,
    done: false,
    currentFixture: null,
  };
  for (const f of season.fixtures) {
    if (f.homeId === playerClubId || f.awayId === playerClubId) f.isPlayer = true;
  }
  return season;
}

export function nextPlayerFixture(season) {
  return season.fixtures.find((f) => f.isPlayer && f.round === season.matchday && !f.played) || null;
}

export function roundFixtures(season, round) {
  return season.fixtures.filter((f) => f.round === round);
}

function poisson(lambda, rng) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k += 1; p *= rng.next(); } while (p > L && k < 12);
  return k - 1;
}

function pickScorerIndex(rng) {
  // Forwards score most, then midfielders, then defenders.
  const roll = rng.next();
  if (roll < 0.45) return rng.pick([5, 6]);
  if (roll < 0.8) return rng.pick([3, 4]);
  return rng.pick([1, 2]);
}

export function recordSeasonGoal(season, clubId, number) {
  const key = `${clubId}|${number}`;
  const entry = season.scorers[key] || {
    clubId, number, name: squadNameFor(season, clubId, number), goals: 0,
  };
  entry.goals += 1;
  season.scorers[key] = entry;
  return entry;
}

// Returns the matchday the player is banned for, or 0.
export function recordSeasonYellow(season, clubId, number) {
  const key = `${clubId}|${number}`;
  const count = (season.cards[key] || 0) + 1;
  season.cards[key] = count;
  if (count % BAN_YELLOWS === 0) {
    season.bans[key] = season.matchday + 1;
    return season.matchday + 1;
  }
  return 0;
}

export function bannedForMatchday(season, clubId, number, matchday) {
  return season.bans[`${clubId}|${number}`] === matchday;
}

export function seasonBansList(season) {
  return Object.entries(season.bans).map(([key, md]) => {
    const [clubId, num] = key.split('|');
    return {
      clubId, number: Number(num), name: squadNameFor(season, clubId, Number(num)),
      matchday: md, yellows: season.cards[key] || 0,
    };
  }).sort((a, b) => a.matchday - b.matchday);
}

export function simulateFixture(season, fixture) {
  const rng = createRng(hashSeed(`${season.seed}|${fixture.round}|${fixture.homeId}|${fixture.awayId}`));
  const home = clubById(fixture.homeId);
  const away = clubById(fixture.awayId);
  const lamHome = Math.max(0.3, Math.min(3.2, 1.35 + (home.attack - away.defence) / 120));
  const lamAway = Math.max(0.3, Math.min(3.0, 1.15 + (away.attack - home.defence) / 120));
  const hg = poisson(lamHome, rng);
  const ag = poisson(lamAway, rng);
  fixture.homeGoals = hg;
  fixture.awayGoals = ag;
  fixture.played = true;
  for (let i = 0; i < hg; i++) {
    const idx = pickScorerIndex(rng);
    recordSeasonGoal(season, fixture.homeId, SHIRT_NUMBERS[idx]);
  }
  for (let i = 0; i < ag; i++) {
    const idx = pickScorerIndex(rng);
    recordSeasonGoal(season, fixture.awayId, SHIRT_NUMBERS[idx]);
  }
  return fixture;
}

export function recordPlayerMatch(season, fixture, homeGoals, awayGoals) {
  fixture.homeGoals = homeGoals;
  fixture.awayGoals = awayGoals;
  fixture.played = true;
  return fixture;
}

export function simulateRound(season, round) {
  for (const f of roundFixtures(season, round)) {
    if (!f.played && !f.isPlayer) simulateFixture(season, f);
  }
}

function emptyRow(club) {
  return { club, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 };
}

// League table with tie-breakers in order: points, goal
// difference, goals for, head-to-head points, head-to-head goal
// difference, then club name (deterministic last resort).
export function seasonTable(season) {
  const rows = new Map(CLUBS.map((c) => [c.id, emptyRow(c)]));
  for (const f of season.fixtures) {
    if (!f.played) continue;
    const h = rows.get(f.homeId), a = rows.get(f.awayId);
    h.p += 1; a.p += 1;
    h.gf += f.homeGoals; h.ga += f.awayGoals;
    a.gf += f.awayGoals; a.ga += f.homeGoals;
    h.gd = h.gf - h.ga; a.gd = a.gf - a.ga;
    if (f.homeGoals > f.awayGoals) { h.w += 1; a.l += 1; h.pts += 3; }
    else if (f.homeGoals < f.awayGoals) { a.w += 1; h.l += 1; a.pts += 3; }
    else { h.d += 1; a.d += 1; h.pts += 1; a.pts += 1; }
  }
  const table = [...rows.values()];
  table.sort((x, y) => (y.pts - x.pts) || (y.gd - x.gd) || (y.gf - x.gf));
  // Head-to-head inside each group still tied on pts/GD/GF.
  let i = 0;
  while (i < table.length) {
    let j = i + 1;
    while (j < table.length && table[j].pts === table[i].pts && table[j].gd === table[i].gd && table[j].gf === table[i].gf) j += 1;
    if (j - i > 1) {
      const group = table.slice(i, j);
      const ids = new Set(group.map((r) => r.club.id));
      const h2h = new Map(group.map((r) => [r.club.id, { pts: 0, gd: 0 }]));
      for (const f of season.fixtures) {
        if (!f.played || !ids.has(f.homeId) || !ids.has(f.awayId)) continue;
        const h = h2h.get(f.homeId), a = h2h.get(f.awayId);
        h.gd += f.homeGoals - f.awayGoals;
        a.gd += f.awayGoals - f.homeGoals;
        if (f.homeGoals > f.awayGoals) h.pts += 3;
        else if (f.homeGoals < f.awayGoals) a.pts += 3;
        else { h.pts += 1; a.pts += 1; }
      }
      group.sort((x, y) => {
        const hx = h2h.get(x.club.id), hy = h2h.get(y.club.id);
        return (hy.pts - hx.pts) || (hy.gd - hx.gd) || (x.club.name < y.club.name ? -1 : 1);
      });
      table.splice(i, group.length, ...group);
    }
    i = j;
  }
  return table;
}

export function seasonPosition(season) {
  const table = seasonTable(season);
  const idx = table.findIndex((r) => r.club.id === season.playerClub);
  return { position: idx + 1, points: table[idx].pts, table };
}

export function topScorers(season, n = 5) {
  return Object.values(season.scorers)
    .sort((a, b) => (b.goals - a.goals) || (a.name < b.name ? -1 : 1))
    .slice(0, n);
}

export function seasonTopScorer(season) {
  return topScorers(season, 1)[0] || null;
}

// Bans served on a matchday drop off once that matchday is done.
export function clearServedBans(season) {
  for (const [key, md] of Object.entries(season.bans)) {
    if (md <= season.matchday) delete season.bans[key];
  }
}

export function seasonClubRating(clubId) {
  return clubRating(clubById(clubId));
}
