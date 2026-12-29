// Stone physics: pebbled-ice friction, rotation curl that grows as the
// stone slows, sweeping that eases both, and elastic stone-on-stone hits.
import { SHEET, outOfPlay } from './sheet.js';

export const ICE = {
  friction: 58,        // px/s^2 of drag on unswept ice
  sweptFriction: 34,   // drag while the brushes are working
  curl: 13,            // peak lateral acceleration from rotation
  restitution: 0.94,   // stone-on-stone bounciness
  stopSpeed: 4,        // below this a stone is at rest
};

export function weightToSpeed(weight) {
  return 185 + weight * 3.65;
}

export function speedToWeight(speed) {
  return (speed - 185) / 3.65;
}

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, dead: false, delivered: false, touched: false, id: 0,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

function stepStone(stone, dt, sweep) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const sweeping = sweep && sweep.stone === stone ? sweep.intensity : 0;

  // Curl: the rotating stone grips and bends sideways, harder as it slows.
  // Sweeping polishes the path, so the bend mostly straightens out.
  const grip = Math.min(1.7, Math.max(0.32, 150 / speed));
  const curlAccel = stone.spin * ICE.curl * grip * (1 - 0.62 * sweeping);
  stone.vx += -uy * curlAccel * dt;
  stone.vy += ux * curlAccel * dt;

  const drag = ICE.friction - (ICE.friction - ICE.sweptFriction) * sweeping;
  const next = Math.max(0, speed - drag * dt);
  if (next <= ICE.stopSpeed && speed < 26) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const scale = next / speed;
  stone.vx *= scale;
  stone.vy *= scale;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 2.4;
}

function collide(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = SHEET.stoneR * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq >= min * min || distSq === 0) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  if (along >= 0) return;
  const impulse = -(1 + ICE.restitution) * along / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  // A glancing hit steals a little rotation from both handles.
  a.spin *= 0.72;
  b.spin = b.spin * 0.72 + a.spin * 0.18;
  a.moving = Math.hypot(a.vx, a.vy) > ICE.stopSpeed;
  b.moving = Math.hypot(b.vx, b.vy) > ICE.stopSpeed;
  a.touched = true;
  b.touched = true;
  if (events) events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, -along / 320) });
}

// Advance every live stone. sweep is { stone, intensity } or null; the
// delivered stone is the only one the brushes can help.
export function stepPhysics(stones, dt, sweep, events) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const stone of stones) {
      if (!stone.dead && stone.moving) stepStone(stone, h, sweep);
    }
    for (let a = 0; a < stones.length; a++) {
      if (stones[a].dead) continue;
      for (let b = a + 1; b < stones.length; b++) {
        if (!stones[b].dead) collide(stones[a], stones[b], events);
      }
    }
    for (const stone of stones) {
      if (!stone.dead && outOfPlay(stone)) {
        stone.dead = true;
        stone.moving = false;
        if (events) events.push({ type: 'out', stone });
      }
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.dead && s.moving);
}

// Ghost-run one delivery on a clone: where the aim line ends, and the
// whole curling path it takes to get there.
export function predictPath(stones, shot) {
  const ghost = cloneStones(stones);
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  const speed = weightToSpeed(shot.weight);
  stone.vx = Math.cos(shot.angle) * speed;
  stone.vy = Math.sin(shot.angle) * speed;
  stone.spin = shot.spin;
  stone.moving = true;
  stone.delivered = true;
  ghost.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  let contact = null;
  for (let t = 0; t < 14 && anyMoving(ghost); t += 1 / 60) {
    const before = ghost.map((s) => s.touched);
    stepPhysics(ghost, 1 / 60, null, null);
    if (!contact && ghost.some((s, i) => s.touched && !before[i])) {
      contact = { x: stone.x, y: stone.y };
    }
    if (path.length === 0 || Math.hypot(stone.x - path[path.length - 1].x, stone.y - path[path.length - 1].y) > 14) {
      path.push({ x: stone.x, y: stone.y });
    }
    if (stone.dead) break;
  }
  return { path, rest: { x: stone.x, y: stone.y }, contact, dead: stone.dead, stones: ghost };
}
