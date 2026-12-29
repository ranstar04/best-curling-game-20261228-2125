// Match bookkeeping: ends, the hammer, free-guard-zone, and scoring an
// end by which team owns the stones closest to the button.
import { SHEET, distanceToButton, inGuardZone, inHouse, otherTeam } from './sheet.js';

export const STONES_PER_END = 8;

export function newMatch(endsTotal, difficulty) {
  return {
    endsTotal,
    difficulty,
    end: 1,
    scores: { ember: 0, glacier: 0 },
    endScores: [],
    hammer: 'glacier', // Vera holds last stone in the first end
    stones: [],
    thrown: { ember: 0, glacier: 0 },
    turn: 'ember',
    over: false,
    winner: null,
  };
}

export function startEnd(match) {
  match.stones = [];
  match.thrown = { ember: 0, glacier: 0 };
  match.turn = otherTeam(match.hammer);
}

export function deliveriesMade(match) {
  return match.thrown.ember + match.thrown.glacier;
}

export function endComplete(match) {
  return match.thrown.ember >= STONES_PER_END
    && match.thrown.glacier >= STONES_PER_END;
}

// Snapshot the opponent guards the free-guard-zone rule protects: while
// the first four stones of an end are being delivered, a guard in front
// of the house may not be removed from play.
export function protectedGuards(match, team) {
  if (deliveriesMade(match) >= 4) return [];
  return match.stones
    .filter((s) => !s.dead && s.team !== team && inGuardZone(s))
    .map((s) => ({ stone: s, x: s.x, y: s.y }));
}

// After a delivery settles: restore any protected guard that was knocked
// out and remove the delivered stone instead. Returns a note or null.
export function applyFreeGuardZone(guards, delivered) {
  let violated = false;
  for (const guard of guards) {
    if (guard.stone.dead) {
      guard.stone.dead = false;
      guard.stone.x = guard.x;
      guard.stone.y = guard.y;
      guard.stone.vx = 0;
      guard.stone.vy = 0;
      guard.stone.moving = false;
      violated = true;
    }
  }
  if (violated && delivered) {
    delivered.dead = true;
    delivered.moving = false;
    return 'Free guard zone: the guard is restored and the delivered stone comes off.';
  }
  return null;
}

// A delivered stone that never crosses the far hog line, and touches
// nothing on the way, is a hog-line violation and comes off the sheet.
export function applyHogLine(delivered) {
  if (!delivered || delivered.dead || delivered.touched) return null;
  if (delivered.x + SHEET.stoneR < SHEET.hogFarX) {
    delivered.dead = true;
    return 'Hog-line violation: the stone never crossed and comes off.';
  }
  return null;
}

export function liveStones(match) {
  return match.stones.filter((s) => !s.dead);
}

// Who is counting right now, and for how many.
export function countingStones(stones) {
  const inPlay = stones
    .filter((s) => !s.dead && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: null, count: 0, stones: [] };
  const team = inPlay[0].team;
  const counting = [];
  for (const stone of inPlay) {
    if (stone.team !== team) break;
    counting.push(stone);
  }
  return { team, count: counting.length, stones: counting };
}

export function scoreEnd(match) {
  const result = countingStones(match.stones);
  const row = { ember: 0, glacier: 0 };
  if (result.team) {
    row[result.team] = result.count;
    match.scores[result.team] += result.count;
    // The team that did not score takes the hammer; a blank end keeps it.
    match.hammer = otherTeam(result.team);
  }
  match.endScores.push(row);
  return { ...result, row };
}

export function matchDecided(match) {
  if (match.end < match.endsTotal) return false;
  return match.scores.ember !== match.scores.glacier;
}

export function weightCall(weight) {
  if (weight < 32) return 'GUARD';
  if (weight < 40) return 'DRAW';
  if (weight < 47) return 'HOUSE';
  if (weight < 68) return 'TAKEOUT';
  return 'PEEL';
}
