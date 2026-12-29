// Button & Brush — game flow. You skip Ember; Vera Frost skips Glacier.
// Aim with the mouse, set weight and spin, throw, then sweep your stone
// home while the brushes bend its line.
import { SHEET, TEAMS, otherTeam } from './sheet.js';
import { anyMoving, makeStone, predictPath, stepPhysics, weightToSpeed } from './physics.js';
import {
  STONES_PER_END, applyFreeGuardZone, applyHogLine, countingStones,
  endComplete, matchDecided, newMatch, protectedGuards, scoreEnd, startEnd,
} from './match.js';
import { chooseShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { BUTTONS, drawScene } from './render.js';

const canvas = document.getElementById('sheet');
const ctx = canvas.getContext('2d');
const audio = new RinkAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  screen: 'menu',
  // The ends the player chose. match.endsTotal grows by one for an
  // extra end, and that must not leak into the rematch.
  baseEnds: 6,
  match: newMatch(6, 2),
  aim: { angle: -0.08, weight: 37, spin: 1 },
  call: 'draw',
  prediction: null,
  delivered: null,
  guards: [],
  trail: [],
  sweeping: false,
  sweepHeld: false,
  banner: '',
  message: '',
  aiTimer: 0,
  aiShot: null,
  paused: false,
  mouse: { x: 900, y: SHEET.centreY, lastX: 900, lateral: 0 },
  nextId: 1,
};
startEnd(state.match);

function setBanner(banner, message = '') {
  state.banner = banner;
  state.message = message;
}

function refreshPrediction() {
  if (state.screen !== 'aim' && state.screen !== 'aiAim') return;
  const team = state.screen === 'aim' ? 'ember' : 'glacier';
  state.prediction = predictPath(state.match.stones, { team, ...state.aim });
}

function beginTurn() {
  const { match } = state;
  state.delivered = null;
  state.trail = [];
  state.sweeping = false;
  if (endComplete(match)) return finishEnd();
  match.turn = match.thrown.ember <= match.thrown.glacier
    && (match.hammer === 'glacier' || match.thrown.glacier < match.thrown.ember)
    ? (match.hammer === 'glacier' ? 'ember' : 'glacier')
    : otherTeam(match.hammer === 'glacier' ? 'ember' : 'glacier');
  // Simpler and exact: the non-hammer team throws stones 1,3,5… of the end.
  const made = match.thrown.ember + match.thrown.glacier;
  match.turn = made % 2 === 0 ? otherTeam(match.hammer) : match.hammer;
  if (match.turn === 'ember') {
    state.screen = 'aim';
    state.aim = { angle: -0.08, weight: 37, spin: 1 };
    state.call = 'draw';
    const counting = countingStones(match.stones);
    setBanner(
      match.thrown.ember === STONES_PER_END - 1 && match.hammer === 'ember'
        ? 'LAST STONE — HAMMER IN HAND'
        : `END ${match.end} · YOUR STONE ${match.thrown.ember + 1} OF ${STONES_PER_END}`,
      counting.team
        ? `${TEAMS[counting.team].name} is counting ${counting.count}. ${TEAMS[match.hammer].name} holds the hammer.`
        : `House is open. ${TEAMS[match.hammer].name} holds the hammer.`,
    );
  } else {
    state.screen = 'aiAim';
    state.aiShot = chooseShot(match, 'glacier', match.difficulty);
    state.aim = { angle: state.aiShot.angle, weight: state.aiShot.weight, spin: state.aiShot.spin };
    state.aiTimer = 1.15;
    setBanner('VERA FROST AT THE HACK', `Glacier calls: ${state.aiShot.call}.`);
  }
  refreshPrediction();
}

function throwStone(team) {
  const { match } = state;
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.id = state.nextId++;
  const speed = weightToSpeed(state.aim.weight);
  stone.vx = Math.cos(state.aim.angle) * speed;
  stone.vy = Math.sin(state.aim.angle) * speed;
  stone.spin = state.aim.spin;
  stone.moving = true;
  stone.delivered = true;
  state.guards = protectedGuards(match, team);
  match.stones.push(stone);
  match.thrown[team]++;
  state.delivered = stone;
  state.trail = [{ x: stone.x, y: stone.y }];
  state.screen = 'slide';
  setBanner(team === 'ember' ? 'STONE AWAY — SWEEP IT HOME' : 'GLACIER STONE AWAY',
    team === 'ember' ? 'Hold mouse or SPACE to sweep: farther, and straighter.' : 'Watch the line, skip.');
  audio.wake();
  audio.release();
}

function settleDelivery() {
  const { match } = state;
  audio.silence();
  const notes = [];
  const fgz = applyFreeGuardZone(state.guards, state.delivered);
  if (fgz) notes.push(fgz);
  const hog = applyHogLine(state.delivered);
  if (hog) notes.push(hog);
  const counting = countingStones(match.stones);
  if (counting.team) {
    notes.push(`${TEAMS[counting.team].name} counting ${counting.count}.`);
  } else {
    notes.push('Nothing counting yet.');
  }
  state.message = notes.join(' ');
  beginTurn();
  if (state.screen === 'aim' || state.screen === 'aiAim') {
    state.message = notes.join(' ');
  }
}

function finishEnd() {
  const { match } = state;
  const result = scoreEnd(match);
  audio.chime(result.team === 'ember');
  if (matchDecided(match)) {
    match.over = true;
    match.winner = match.scores.ember > match.scores.glacier ? 'ember' : 'glacier';
    state.screen = 'matchOver';
    setBanner('');
  } else if (match.end >= match.endsTotal) {
    // Level after the last end, however the tying point was scored:
    // one extra end decides it, hammer with the team that did not score.
    match.endsTotal++;
    state.screen = 'endScore';
    state.message = result.team
      ? `${TEAMS[result.team].name} scores ${result.count} to tie it — one extra end decides the match.`
      : 'Blank end — we are tied, so one extra end decides it.';
    setBanner('');
  } else {
    state.screen = 'endScore';
    state.message = result.team
      ? `${TEAMS[result.team].name} scores ${result.count} in end ${match.end}.`
      : `Blank end ${match.end} — no score, hammer stays with ${TEAMS[match.hammer].name}.`;
    setBanner('');
  }
}

function nextEnd() {
  const { match } = state;
  match.end++;
  startEnd(match);
  beginTurn();
}

function startMatch() {
  const ends = state.baseEnds;
  const difficulty = state.match.difficulty;
  state.paused = false;
  state.sweepHeld = false;
  state.delivered = null;
  state.trail = [];
  state.match = newMatch(ends, difficulty);
  state.nextId = 1;
  startEnd(state.match);
  audio.wake();
  audio.click();
  beginTurn();
}

function applyCall(call) {
  state.call = call;
  if (call === 'guard') state.aim.weight = 28;
  if (call === 'draw') state.aim.weight = 37;
  if (call === 'takeout') state.aim.weight = 58;
  // A fast takeout barely curls, so it aims almost straight at the
  // button; a draw needs the full curl allowance.
  state.aim.angle = (call === 'takeout' ? -0.022 : -0.085) * state.aim.spin;
  refreshPrediction();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.mouse.lateral = Math.min(1, Math.abs(point.x - state.mouse.lastX) / 26);
  state.mouse.lastX = point.x;
  state.mouse.x = point.x;
  state.mouse.y = point.y;
  if (state.screen === 'aim' && point.x > SHEET.hackX + 40) {
    const angle = Math.atan2(point.y - SHEET.centreY, point.x - SHEET.hackX);
    state.aim.angle = Math.max(-0.16, Math.min(0.16, angle));
    refreshPrediction();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  audio.wake();
  const point = canvasPoint(event);
  if (state.screen === 'menu') {
    if (point.x > 520 && point.x < 760 && point.y > 492 && point.y < 548) startMatch();
    // The setting rows cycle on click, so a mouse-only player is not
    // stuck with the keyboard shortcuts.
    else if (point.x > 400 && point.x < 880 && point.y > 324 && point.y < 368) {
      state.match.difficulty = state.match.difficulty % 3 + 1;
      audio.click();
    } else if (point.x > 400 && point.x < 880 && point.y > 368 && point.y < 412) {
      const options = [4, 6, 8];
      const next = options[(options.indexOf(state.baseEnds) + 1) % options.length];
      state.baseEnds = next;
      state.match.endsTotal = next;
      audio.click();
    }
    return;
  }
  if (state.screen === 'endScore') return nextEnd();
  if (state.screen === 'matchOver') return startMatch();
  if (state.screen === 'slide') {
    state.sweepHeld = true;
    return;
  }
  if (state.screen !== 'aim') return;
  for (const button of BUTTONS) {
    if (point.x >= button.x && point.x <= button.x + button.w
      && point.y >= button.y && point.y <= button.y + button.h) {
      if (button.id === 'throw') throwStone('ember');
      else if (button.id === 'spin') {
        state.aim.spin *= -1;
        refreshPrediction();
      } else applyCall(button.id);
      audio.click();
      return;
    }
  }
  if (point.y < 642) {
    if (event.pointerType === 'touch') {
      // A tap aims; it must not also throw, or a touch player can
      // never set a line. The THROW button releases the stone.
      if (point.x > SHEET.hackX + 40) {
        const angle = Math.atan2(point.y - SHEET.centreY, point.x - SHEET.hackX);
        state.aim.angle = Math.max(-0.16, Math.min(0.16, angle));
        refreshPrediction();
      }
      return;
    }
    throwStone('ember');
  }
});

window.addEventListener('pointerup', () => { state.sweepHeld = false; });
canvas.addEventListener('wheel', (event) => {
  if (state.screen !== 'aim') return;
  event.preventDefault();
  state.aim.weight = Math.max(8, Math.min(96, state.aim.weight - Math.sign(event.deltaY) * 1.6));
  refreshPrediction();
}, { passive: false });

const keys = new Set();
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  audio.wake();
  if (key === 'm') {
    audio.muted = !audio.muted;
    if (audio.muted) audio.silence();
    return;
  }
  if (key === 'p') {
    state.paused = !state.paused;
    if (state.paused) audio.silence();
  }
  if (state.screen === 'menu') {
    if (key === '1' || key === '2' || key === '3') state.match.difficulty = Number(key);
    if (key === '4' || key === '6' || key === '8') {
      state.baseEnds = Number(key);
      state.match.endsTotal = Number(key);
    }
    if (key === 'enter' || key === ' ') startMatch();
    return;
  }
  if (key === 'r') {
    state.screen = 'menu';
    state.paused = false;
    state.sweepHeld = false;
    state.delivered = null;
    state.trail = [];
    state.match = newMatch(state.baseEnds, state.match.difficulty);
    startEnd(state.match);
    setBanner('');
    audio.silence();
    return;
  }
  if (state.screen === 'endScore' && (key === 'enter' || key === ' ')) return nextEnd();
  if (state.screen === 'matchOver' && (key === 'enter' || key === ' ')) return startMatch();
  if (state.screen === 'aim') {
    if (key === 'arrowup' || key === 'w') state.aim.weight = Math.min(96, state.aim.weight + 1.4);
    if (key === 'arrowdown' || key === 's') state.aim.weight = Math.max(8, state.aim.weight - 1.4);
    if (key === 'arrowleft') state.aim.angle = Math.max(-0.16, state.aim.angle - 0.004);
    if (key === 'arrowright') state.aim.angle = Math.min(0.16, state.aim.angle + 0.004);
    if (key === 'a' || key === 'q') state.aim.spin = -1;
    if (key === 'd' || key === 'e') state.aim.spin = 1;
    if (key === '1') applyCall('guard');
    if (key === '2') applyCall('draw');
    if (key === '3') applyCall('takeout');
    if (key === ' ' || key === 'enter') throwStone('ember');
    refreshPrediction();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

function sweepIntensity() {
  const stone = state.delivered;
  if (!stone || stone.dead || !stone.moving) return 0;
  if (stone.team === 'ember') {
    const held = state.sweepHeld || keys.has(' ') || keys.has('shift');
    return held ? Math.min(1, 0.62 + state.mouse.lateral * 0.55) : 0;
  }
  // Vera's sweepers work when her stone looks light.
  const speed = Math.hypot(stone.vx, stone.vy);
  return speed < 205 && stone.x < SHEET.teeX - 40 ? 0.85 : 0;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = shotMode ? 2.35 : now / 1000;
  if (!shotMode && !state.paused) {
    if (state.screen === 'aiAim') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) throwStone('glacier');
    } else if (state.screen === 'slide') {
      const intensity = sweepIntensity();
      state.sweeping = intensity > 0;
      const events = [];
      stepPhysics(state.match.stones, dt,
        intensity > 0 ? { stone: state.delivered, intensity } : null, events);
      for (const event of events) {
        if (event.type === 'clack') audio.clack(event.power);
      }
      const stone = state.delivered;
      if (stone && !stone.dead) {
        const tail = state.trail[state.trail.length - 1];
        if (!tail || Math.hypot(stone.x - tail.x, stone.y - tail.y) > 7) {
          state.trail.push({ x: stone.x, y: stone.y });
          if (state.trail.length > 110) state.trail.shift();
        }
        audio.setSlide(Math.hypot(stone.vx, stone.vy), state.sweeping);
      }
      state.mouse.lateral *= 0.86;
      if (!anyMoving(state.match.stones)) settleDelivery();
    }
  }
  drawScene(ctx, state, time);
  requestAnimationFrame(frame);
}

// Staged scenes for the entry screenshots: real renders of this same
// code, frozen mid-end so the sheet, house, both teams, brush trail and
// the end / hammer / score bug all read at a glance.
function stageStone(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.id = state.nextId++;
  stone.angle = angle;
  state.match.stones.push(stone);
  return stone;
}

function stageTrail(toX, toY, bend) {
  state.trail = [];
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    state.trail.push({
      x: SHEET.hackX + (toX - SHEET.hackX) * t,
      y: SHEET.centreY + (toY - SHEET.centreY) * t + Math.sin(t * Math.PI) * bend,
    });
  }
}

function stageShot(which) {
  const { match } = state;
  match.endScores = [
    { ember: 2, glacier: 0 }, { ember: 0, glacier: 3 }, { ember: 3, glacier: 1 },
  ];
  if (which === '2') {
    match.endScores = [{ ember: 2, glacier: 0 }];
    match.end = 2;
    match.scores = { ember: 2, glacier: 0 };
    match.hammer = 'glacier';
    match.thrown = { ember: 3, glacier: 3 };
    stageStone('glacier', 1048, 340, 0.4);
    stageStone('ember', 998, 396, 1.2);
    stageStone('glacier', 872, 292, 2.1);
    stageStone('ember', 1092, 414, 0.9);
    state.screen = 'aim';
    state.aim = { angle: -0.075, weight: 37, spin: 1 };
    state.call = 'draw';
    setBanner('END 2 · YOUR STONE 4 OF 8', 'Glacier counting 1. Glacier holds the hammer.');
    refreshPrediction();
    return;
  }
  if (which === '3') {
    match.endScores = [
      { ember: 3, glacier: 0 }, { ember: 0, glacier: 2 },
      { ember: 2, glacier: 0 }, { ember: 1, glacier: 4 },
    ];
    match.end = 5;
    match.scores = { ember: 6, glacier: 6 };
    match.hammer = 'glacier';
    match.thrown = { ember: 7, glacier: 6 };
    stageStone('ember', 1042, 356, 0.3);
    stageStone('ember', 1006, 404, 1.4);
    stageStone('glacier', 1088, 398, 2.4);
    stageStone('glacier', 966, 310, 0.8);
    stageStone('ember', 884, 300, 1.9);
    stageStone('glacier', 902, 438, 0.5);
    const stone = stageStone('glacier', 792, 344, 1.1);
    stone.moving = true;
    stone.vx = 260;
    state.delivered = stone;
    state.screen = 'slide';
    state.sweeping = true;
    state.aim = { angle: -0.02, weight: 58, spin: -1 };
    stageTrail(792, 344, -34);
    setBanner('VERA CALLS THE TAKEOUT', 'End 5, tied 6–6. Glacier holds the hammer.');
    return;
  }
  if (which === '4') {
    match.end = 1;
    match.scores = { ember: 0, glacier: 0 };
    match.hammer = 'glacier';
    match.endScores = [];
    stageStone('ember', 1022, 374, 0.7);
    stageStone('glacier', 1064, 332, 1.8);
    stageStone('ember', 876, 318, 2.6);
    stageStone('glacier', 1110, 420, 0.2);
    state.screen = 'menu';
    return;
  }
  // Cover: end 4, Ember sweeping a draw home with the hammer waiting.
  match.end = 4;
  match.scores = { ember: 5, glacier: 4 };
  match.hammer = 'ember';
  match.thrown = { ember: 5, glacier: 6 };
  stageStone('glacier', 1046, 342, 0.4);
  stageStone('ember', 1000, 394, 1.3);
  stageStone('glacier', 868, 296, 2.2);
  stageStone('ember', 886, 430, 0.9);
  stageStone('glacier', 1094, 412, 1.7);
  stageStone('ember', 958, 302, 2.9);
  const stone = stageStone('ember', 748, 388, 0.8);
  stone.moving = true;
  stone.vx = 150;
  stone.vy = -12;
  state.delivered = stone;
  state.screen = 'slide';
  state.sweeping = true;
  state.aim = { angle: 0.03, weight: 41, spin: 1 };
  stageTrail(748, 388, 42);
  setBanner('END 4 · EMBER SWEEPING IT HOME', 'Ember 5 — 4 Glacier. Ember holds the hammer.');
}

if (shotMode) stageShot(shotMode);
requestAnimationFrame(frame);
