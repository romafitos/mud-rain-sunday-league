# MUD & RAIN SUNDAY LEAGUE

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/romafitos/mud-rain-sunday-league/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/romafitos/mud-rain-sunday-league/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Weather changes the ball — 7-a-side, 8 village clubs, a 14-matchday season, 4 rain states, 12 set plays, 3 stamina zones, penalties.**

A village Sunday-league football game where the weather is the opponent.
Rain changes how the ball behaves: a wet ball skids farther and grips less.
Mud patches slow your players down and ruin their first touch. Stamina is
the resource that decides late goals — sprint in the mud and you will be
spent by the second half.

## How to play

Open `game/index.html` in a desktop browser. No build step, no network,
no files besides the ones in `game/`.

- **WASD / arrows** — move the highlighted player
- **SPACE** — pass (click a teammate to pass to them)
- **X** — hold to charge a shot, release to shoot (with curl)
- **SHIFT** — sprint (drains stamina, faster in mud)
- **C** — slide tackle
- **P** — pause · **R** — instant restart · **M** — mute

## What is in the game

- A full match: kick-off, goals and resets, half-time, full-time,
  golden-goal extra time, and a penalty shootout when it is still level.
- 7v7 plus 3 subs per side, across 8 invented village clubs, each with
  its own kit, ratings and motto. No real club or player names anywhere.
- 4 rain states (dry, drizzle, downpour, storm) that can change
  mid-match, each with its own friction and grip table, plus mud patches
  that grow as it rains.
- 12 named set plays: corners, free kicks, throw-ins and kick-offs,
  each with its own routine.
- 3 stamina zones (fresh, blowing, spent) with a visible bar; sprinting
  and mud drain it, standing still recovers it.
- A tournament mode: the 4-team Village Cup (two semi-finals and a final),
  with progress saved between sessions.
- A season mode: the Sunday League — 14 matchdays, home and away against
  each of the other 7 village clubs. A league table with real tie-breakers
  (points, goal difference, goals for, head-to-head), the other three
  fixtures simulated every round so the table moves even when you don't
  play, a top-scorer race across the season, and yellow-card accumulation:
  3 yellows earns a 1-match ban, shown on the team sheet and served by a
  substitute starting in your place. League draws stand — a point each,
  no extra time. Win the league and the champions screen lifts the trophy,
  with the final table and the golden boot.
- The season is visible in the match itself: a HUD chip shows the
  matchday (MD n/14) and your league position, and the TV scoreboard card
  carries the same line.
- 40+ crowd dots that wave, jump and chant when a goal goes in, plus
  confetti, a match-stats screen (possession, shots, pass accuracy,
  tackles) and a man of the match.
- Real little footballers, not tokens: every player is a three-quarter
  figure with a run cycle, kit colours, a big shirt number, a face and
  hair of their own, and socks and shirts that get caked in mud.
- A soaked pitch: wet sheen on the mowing stripes, puddles that ripple in
  the rain, boot prints left in the mud, mud spray on sprints and slide
  tackles, and a water mist behind a skidding ball.
- GOAL CAM: when a goal goes in the camera punches in on the net, the
  beaten keeper and the scorer, letterboxed with the scoreline, then eases
  back out for the restart.
- Synthesised sound only (WebAudio): kick thump, whistle, crowd roar,
  rain loop. No audio files. A storm sounds different from a drizzle —
  the rain loop follows the weather.

## Structure

Every source file has one clear job, named for what it does:

| File | Job |
|---|---|
| `game/src/config.js` | every feel number in one place |
| `game/src/rng.js` | seeded RNG, the only randomness source |
| `game/src/input.js` | keyboard + mouse |
| `game/src/physics.js` | disc physics, collisions, curl |
| `game/src/ball.js` | ball roll, skid, arc, shadow |
| `game/src/player.js` | player state machine + stamina |
| `game/src/teamAI.js` | pressing, shape, pass choice |
| `game/src/goalkeeper.js` | keeper positioning + diving |
| `game/src/tactics.js` | formations + 12 set plays |
| `game/src/match.js` | clock, goals, referee, penalties, season hooks |
| `game/src/season.js` | 14-matchday season: fixtures, table, simulated results, top scorer, bans |
| `game/src/seasonScreens.js` | league table screen, team sheet, champions screen |
| `game/src/commentary.js` | village commentator: score, weather, stamina lines |
| `game/src/weather.js` | rain + mud model |
| `game/src/crowd.js` | crowd, chants, confetti |
| `game/src/pitch.js` | pitch markings + mud |
| `game/src/render.js` | draw order, trails, screen shake |
| `game/src/figures.js` | footballer figures: run cycle, slide, dive |
| `game/src/pitchfx.js` | wet sheen, puddles, boot prints, spray |
| `game/src/camera.js` | wide view + GOAL CAM zoom |
| `game/src/audio.js` | synthesised sound |
| `game/src/hud.js` | scoreboard, clock, stamina bars |
| `game/src/screens.js` | menu, select, pause, full-time |
| `game/src/data/teams.js` | the 8 village clubs |
| `game/src/data/names.min.js` | invented names, chants, lines (data) |
| `game/src/broadcast.js` | TV follow-cam, minimap, live twist chips, pass lanes |
| `game/src/officials.js` | referee, assistants, fouls + yellows, benches, coaches |
| `game/src/stadium.js` | terraces, corner flags in the wind |
| `game/src/main.js` | boot + 60 Hz fixed-step loop |

Deterministic: one seeded RNG, a fixed 60 Hz timestep, and `?shot=`
states (`kickoff`, `foul`, `goal`, `goalcam`, `select`, `fulltime`,
`season`, `champions`) for screenshots.
Automated play-tests read `window.render_game_to_text()` (a JSON view of
the match) and step the loop with `window.advanceTime(ms)`.

## License

MIT — see [LICENSE](LICENSE).
