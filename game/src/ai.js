// Vera Frost, the Glacier skip. She reads the house, ghost-runs a menu
// of candidate shots through the real physics, and plays the one that
// leaves her counting — with hands that shake a little on easy.
import { SHEET, distanceToButton, inHouse, otherTeam } from './sheet.js';
import { predictPath } from './physics.js';
import { countingStones, deliveriesMade, STONES_PER_END } from './match.js';

function evaluate(stones, team) {
  const foe = otherTeam(team);
  const counting = countingStones(stones);
  let value = 0;
  if (counting.team === team) value += counting.count * 2.4;
  if (counting.team === foe) value -= counting.count * 2.4;
  for (const stone of stones) {
    if (stone.dead) continue;
    const d = distanceToButton(stone);
    const closeness = Math.max(0, 1 - d / 260);
    if (inHouse(stone)) value += (stone.team === team ? 1 : -1) * closeness * 1.1;
    // A guard in front of a counting stone is worth keeping.
    const guarding = stone.x > SHEET.hogFarX && stone.x < SHEET.teeX - 60
      && Math.abs(stone.y - SHEET.centreY) < 95 && !inHouse(stone);
    if (guarding) value += stone.team === team ? 0.35 : -0.3;
  }
  return value;
}

function aimAt(targetX, targetY, spin, weight = 37) {
  // Aim off to the side the curl will bend back from. A fast takeout
  // barely curls before it arrives, so it needs far less allowance
  // than a draw that slows and grips all the way down the sheet.
  const allowance = weight <= 42 ? 82 : weight <= 52 ? 34 : weight <= 62 ? 20 : 12;
  const bend = spin * allowance;
  return Math.atan2((targetY - bend) - SHEET.centreY, targetX - SHEET.hackX);
}

function candidates(match, team) {
  const foe = otherTeam(team);
  const list = [];
  const house = SHEET.house;
  const lastStone = match.thrown[team] >= STONES_PER_END - 1;
  const counting = countingStones(match.stones);
  const foeBest = match.stones
    .filter((s) => !s.dead && s.team === foe && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];

  for (const spin of [1, -1]) {
    // Draws: to the button, and tucked behind where a guard would sit.
    list.push({ call: 'draw to the button', weight: 37, spin, angle: aimAt(house.x, house.y, spin) });
    list.push({ call: 'draw behind cover', weight: 39, spin, angle: aimAt(house.x - 26, house.y + spin * 44, spin) });
    list.push({ call: 'come-around draw', weight: 41, spin, angle: aimAt(house.x + 18, house.y - spin * 58, spin) });
    // Guards, centre and corner.
    if (!lastStone) {
      list.push({ call: 'centre guard', weight: 28, spin, angle: aimAt(house.x - 168, house.y, spin) });
      list.push({ call: 'corner guard', weight: 30, spin, angle: aimAt(house.x - 150, house.y + spin * 88, spin) });
    }
    // Takeout on the shot stone, and the soft freeze beside it.
    if (foeBest) {
      list.push({ call: 'takeout', weight: 58, spin, angle: aimAt(foeBest.x, foeBest.y, spin, 58) });
      list.push({ call: 'hit and roll', weight: 50, spin, angle: aimAt(foeBest.x - 6, foeBest.y + spin * 10, spin, 50) });
      list.push({ call: 'freeze', weight: 37, spin, angle: aimAt(foeBest.x - 40, foeBest.y, spin) });
    }
    // When already counting late, peel the guard that protects nothing.
    if (counting.team === team && deliveriesMade(match) > 9) {
      const guard = match.stones.find((s) => !s.dead && s.team === foe
        && s.x > SHEET.hogFarX && s.x < SHEET.teeX && !inHouse(s));
      if (guard) list.push({ call: 'peel the guard', weight: 72, spin, angle: aimAt(guard.x, guard.y, spin, 72) });
    }
  }
  return list;
}

export function chooseShot(match, team, difficulty) {
  const options = candidates(match, team);
  let best = null;
  for (const option of options) {
    const ghost = predictPath(match.stones, { team, ...option });
    let value = evaluate(ghost.stones, team);
    if (ghost.dead) value -= 1.6;
    // Vera prefers keeping the hammer end tidy: small taste for draws.
    if (option.call.includes('draw')) value += 0.12;
    if (!best || value > best.value) best = { ...option, value };
  }
  // Execution error: club hands on easy, a champion's on hard.
  const shake = [0, 0.011, 0.006, 0.0028][difficulty] || 0.006;
  const weightShake = [0, 2.6, 1.5, 0.7][difficulty] || 1.5;
  best.angle += (Math.random() * 2 - 1) * shake;
  best.weight += (Math.random() * 2 - 1) * weightShake;
  return best;
}
