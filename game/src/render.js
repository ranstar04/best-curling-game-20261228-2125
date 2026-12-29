// Everything the judge sees: a pebbled sheet from above, the house,
// granite stones with coloured handles, brush trails and sweepers, and
// a scoreboard that always shows the end, the hammer and the score.
import { SHEET, TEAMS, VIEW, distanceToButton } from './sheet.js';
import { STONES_PER_END, countingStones, weightCall } from './match.js';

export const BUTTONS = [
  { id: 'guard', label: 'GUARD', x: 356, y: 656, w: 104, h: 40 },
  { id: 'draw', label: 'DRAW', x: 468, y: 656, w: 104, h: 40 },
  { id: 'takeout', label: 'TAKEOUT', x: 580, y: 656, w: 116, h: 40 },
  { id: 'spin', label: 'SPIN', x: 704, y: 656, w: 104, h: 40 },
  { id: 'throw', label: 'THROW', x: 1112, y: 652, w: 132, h: 48 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

// Deterministic pebble speckle so the ice looks worked, not flat.
const PEBBLES = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.7 + rand() * 1.7,
      a: 0.05 + rand() * 0.13,
    });
  }
}

export function drawSheet(ctx) {
  const grad = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, '#eaf5fc');
  grad.addColorStop(0.5, '#d9edf9');
  grad.addColorStop(1, '#c8e2f2');
  ctx.fillStyle = '#5d4326';
  roundRect(ctx, SHEET.left - 12, SHEET.top - 12, SHEET.right - SHEET.left + 24, SHEET.bottom - SHEET.top + 24, 18);
  ctx.fill();
  ctx.fillStyle = '#7a5a33';
  roundRect(ctx, SHEET.left - 6, SHEET.top - 6, SHEET.right - SHEET.left + 12, SHEET.bottom - SHEET.top + 12, 14);
  ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  // Lane sheen and pebble.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(120,180,220,0.07)';
    ctx.fillRect(SHEET.left, SHEET.top + i * 108, SHEET.right - SHEET.left, 108);
  }
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHouse(ctx);
  // Lines: centre, hog lines, tee, back, sides.
  ctx.strokeStyle = 'rgba(30,80,120,0.55)';
  ctx.lineWidth = 2;
  line(ctx, SHEET.left, SHEET.centreY, SHEET.right, SHEET.centreY);
  ctx.strokeStyle = '#c33d2e';
  ctx.lineWidth = 5;
  line(ctx, SHEET.hogNearX, SHEET.sideTop, SHEET.hogNearX, SHEET.sideBottom);
  line(ctx, SHEET.hogFarX, SHEET.sideTop, SHEET.hogFarX, SHEET.sideBottom);
  ctx.strokeStyle = 'rgba(30,80,120,0.7)';
  ctx.lineWidth = 3;
  line(ctx, SHEET.teeX, SHEET.sideTop, SHEET.teeX, SHEET.sideBottom);
  line(ctx, SHEET.backX, SHEET.sideTop, SHEET.backX, SHEET.sideBottom);
  line(ctx, SHEET.left, SHEET.sideTop, SHEET.right, SHEET.sideTop);
  line(ctx, SHEET.left, SHEET.sideBottom, SHEET.right, SHEET.sideBottom);
  // Hack: two footholds the delivery pushes from.
  ctx.fillStyle = '#33424f';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 16, 26, 4); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 8, 16, 26, 4); ctx.fill();
  text(ctx, 'HACK', SHEET.hackX - 18, SHEET.centreY + 62, 13, 'rgba(30,80,120,0.75)', 'center');
  text(ctx, 'HOG LINE', SHEET.hogFarX, SHEET.sideTop - 18, 13, '#c33d2e', 'center');
  text(ctx, 'TEE LINE', SHEET.teeX, SHEET.sideTop - 18, 13, 'rgba(30,80,120,0.8)', 'center');
  text(ctx, 'BACK LINE', SHEET.backX, SHEET.sideBottom + 20, 13, 'rgba(30,80,120,0.8)', 'center');
  text(ctx, 'BUTTON & BRUSH ICE', 470, SHEET.sideTop - 18, 14, 'rgba(30,80,120,0.45)', 'center');
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawHouse(ctx) {
  const { x, y, radii } = SHEET.house;
  const rings = ['#2e6fb7', '#f4f9fd', '#c33d2e', '#f4f9fd'];
  radii.forEach((r, i) => {
    ctx.fillStyle = rings[i];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStone(ctx, stone, counting) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneR;
  ctx.fillStyle = 'rgba(25,55,85,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, r + 2, r - 3, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r + 2);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.55, '#b9c1c9');
  body.addColorStop(1, '#77828d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Running band and the coloured handle, turned by the stone's rotation.
  ctx.strokeStyle = 'rgba(70,85,100,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -4.5, 22, 5.5, 3);
  ctx.fill();
  ctx.fillStyle = '#e8edf1';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (counting) {
    ctx.strokeStyle = '#f5b921';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The polished ribbon the brushes leave, plus frost spray while sweeping.
export function drawBrushTrail(ctx, trail, sweeping, time) {
  if (!trail || trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + fade * 0.38})`;
    ctx.lineWidth = 10 + fade * 16;
    ctx.lineCap = 'round';
    line(ctx, a.x, a.y, b.x, b.y);
    ctx.strokeStyle = `rgba(140,200,240,${fade * 0.35})`;
    ctx.lineWidth = 3;
    line(ctx, a.x, a.y - 9, b.x, b.y - 9);
    line(ctx, a.x, a.y + 9, b.x, b.y + 9);
  }
  if (sweeping) {
    const head = trail[trail.length - 1];
    for (let i = 0; i < 14; i++) {
      const spread = Math.sin(time * 31 + i * 2.4) * 26;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 4) * 0.12})`;
      ctx.beginPath();
      ctx.arc(head.x - 8 - (i % 5) * 7, head.y + spread, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSweeper(ctx, x, y, colour, phase, flip) {
  const sway = Math.sin(phase) * 10;
  ctx.strokeStyle = 'rgba(25,55,85,0.3)';
  ctx.lineWidth = 5;
  line(ctx, x - 8, y + 16, x + 14, y + 18);
  // Legs in a skating stride, torso leaning into the brush.
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  line(ctx, x, y + 4, x - 13, y + 17);
  line(ctx, x, y + 4, x + 12, y + 15);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 9;
  line(ctx, x, y + 4, x + 7, y - 13);
  ctx.fillStyle = '#f0c8a8';
  ctx.beginPath();
  ctx.arc(x + 9, y - 19, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x + 9, y - 21, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();
  // Arms and the brush, scrubbing side to side ahead of the stone.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 5;
  line(ctx, x + 6, y - 9, x + 24, y + 2 + sway * flip);
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 4;
  line(ctx, x + 18, y - 2 + sway * flip, x + 34, y + 8 + sway * flip);
  ctx.fillStyle = '#e8b23a';
  roundRect(ctx, x + 28, y + 4 + sway * flip, 20, 9, 3);
  ctx.fill();
}

export function drawSweepers(ctx, stone, time) {
  if (!stone || stone.dead) return;
  const colour = TEAMS[stone.team].handle;
  drawSweeper(ctx, stone.x + 6, stone.y - 44, colour, time * 13, 1);
  drawSweeper(ctx, stone.x + 6, stone.y + 46, colour, time * 13 + 2.2, -1);
}

export function drawAim(ctx, aim, prediction, team) {
  if (!prediction) return;
  const colour = TEAMS[team].handle;
  ctx.fillStyle = colour;
  prediction.path.forEach((point, i) => {
    if (i % 2 === 1) return;
    ctx.globalAlpha = 0.25 + 0.6 * (i / Math.max(1, prediction.path.length));
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Where it would come to rest, and the curl arrow at the hack.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(prediction.rest.x, prediction.rest.y, SHEET.stoneR + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const bend = aim.spin > 0 ? 1 : -1;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(SHEET.hackX + 34, SHEET.centreY, 24, bend > 0 ? -0.4 : 0.4, bend > 0 ? 1.5 : -1.5, bend < 0);
  ctx.stroke();
  text(ctx, aim.spin > 0 ? 'IN-TURN' : 'OUT-TURN', SHEET.hackX + 36, SHEET.centreY + 52, 13, colour, 'center');
}

function drawHammer(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#8a6a3b';
  roundRect(ctx, -3, -4, 26, 6, 3);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, 16, -9, 12, 16, 3);
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, state) {
  const { match } = state;
  ctx.fillStyle = '#0d2236';
  ctx.fillRect(0, 0, VIEW.width, 78);
  ctx.fillStyle = 'rgba(140,200,240,0.25)';
  ctx.fillRect(0, 78, VIEW.width, 2);
  text(ctx, 'BUTTON & BRUSH', 28, 26, 24, '#eaf5fc');
  text(ctx, 'CHAMPIONSHIP CURLING', 28, 56, 13, '#8fc3e8');

  const counting = countingStones(match.stones);
  const centre = 640;
  text(ctx, `END ${match.end} OF ${match.endsTotal} · HAMMER: ${TEAMS[match.hammer].name}`, centre, 20, 16, '#ffd98a', 'center');
  // Score bug: both teams, both scores, hammer icon by its owner's score.
  const bug = (team, x, align) => {
    const t = TEAMS[team];
    text(ctx, t.name, x, 52, 21, t.ink, align);
    text(ctx, String(match.scores[team]), x + (align === 'right' ? 44 : -44), 52, 30, '#ffffff', 'center');
    if (match.hammer === team) {
      drawHammer(ctx, align === 'right' ? centre - 26 : centre + 2, 44, t.handle);
    }
  };
  bug('ember', centre - 92, 'right');
  text(ctx, '—', centre, 52, 24, '#8fc3e8', 'center');
  bug('glacier', centre + 92, 'left');
  if (counting.team) {
    text(ctx, `${TEAMS[counting.team].name} COUNTING ${counting.count}`, centre, 72, 12, TEAMS[counting.team].light, 'center');
  }

  // End-by-end card and stones remaining, top right.
  const cardX = 1006;
  text(ctx, 'END', cardX, 18, 11, '#8fc3e8', 'center');
  const cardStep = match.endsTotal > 6 ? 24 : 30;
  for (let e = 0; e < match.endsTotal; e++) {
    const x = cardX + 34 + e * cardStep;
    text(ctx, String(e + 1), x, 18, 11, e + 1 === match.end ? '#ffd98a' : '#8fc3e8', 'center');
    const row = match.endScores[e];
    text(ctx, row ? String(row.ember) : '·', x, 40, 15, TEAMS.ember.ink, 'center');
    text(ctx, row ? String(row.glacier) : '·', x, 62, 15, TEAMS.glacier.ink, 'center');
  }
  text(ctx, 'EMB', cardX, 40, 11, TEAMS.ember.ink, 'center');
  text(ctx, 'GLA', cardX, 62, 11, TEAMS.glacier.ink, 'center');
  for (const team of ['ember', 'glacier']) {
    const left = STONES_PER_END - match.thrown[team];
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.fillStyle = i < left ? TEAMS[team].handle : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(282 + i * 17, team === 'ember' ? 26 : 48, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, 'STONES LEFT', 282, 66, 10, '#8fc3e8');
}

export function drawControls(ctx, state) {
  ctx.fillStyle = '#0d2236';
  ctx.fillRect(0, 642, VIEW.width, 78);
  const { aim, screen } = state;
  // Weight meter with the calls marked along it.
  text(ctx, 'WEIGHT', 36, 660, 13, '#8fc3e8');
  const meterX = 36;
  const meterW = 252;
  const zones = [[0, 32, '#3d6e8f'], [32, 40, '#2e9e6b'], [40, 47, '#d9a441'], [47, 100, '#c33d2e']];
  for (const [from, to, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(meterX + meterW * from / 100, 676, meterW * (to - from) / 100, 16);
  }
  text(ctx, 'GUARD', meterX + 40, 684, 10, '#ffffff', 'center');
  text(ctx, 'DRAW', meterX + 91, 684, 10, '#ffffff', 'center');
  text(ctx, 'TAKEOUT', meterX + 184, 684, 10, '#ffffff', 'center');
  const needleX = meterX + meterW * aim.weight / 100;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(needleX, 668);
  ctx.lineTo(needleX - 7, 656);
  ctx.lineTo(needleX + 7, 656);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(needleX - 2, 668, 4, 30);
  text(ctx, `${weightCall(aim.weight)} ${Math.round(aim.weight)}`, meterX + meterW, 660, 15, '#ffd98a', 'right');

  for (const button of BUTTONS) {
    const active = (button.id === 'spin' && aim.spin > 0)
      || (button.id !== 'spin' && button.id !== 'throw' && state.call === button.id);
    ctx.fillStyle = button.id === 'throw' ? '#c33d2e' : active ? '#2e6fb7' : '#1a3a56';
    roundRect(ctx, button.x, button.y, button.w, button.h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,210,245,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const label = button.id === 'spin'
      ? (aim.spin > 0 ? 'SPIN ↻ IN' : 'SPIN ↺ OUT')
      : button.label;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, button.id === 'throw' ? 19 : 15, '#ffffff', 'center');
  }
  const hint = screen === 'slide'
    ? 'HOLD MOUSE / SPACE — SWEEP!  Sweeping carries it farther and straighter.'
    : 'Mouse aims · wheel / ↑↓ weight · A/D spin · SPACE throw · hold to sweep · M sound';
  text(ctx, hint, 640, 712, 13, '#8fc3e8', 'center');
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.fillStyle = 'rgba(10,28,45,0.86)';
  roundRect(ctx, 330, 100, 620, state.message ? 80 : 56, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, state.banner, 640, state.message ? 126 : 128, 26, '#ffd98a', 'center');
  if (state.message) text(ctx, state.message, 640, 158, 15, '#eaf5fc', 'center');
}

export function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(8,22,38,0.72)';
  ctx.fillRect(0, 78, VIEW.width, 564);
  ctx.fillStyle = 'rgba(13,34,54,0.96)';
  roundRect(ctx, 300, 122, 680, 472, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'BUTTON & BRUSH', 640, 188, 46, '#eaf5fc', 'center');
  text(ctx, 'CHAMPIONSHIP CURLING', 640, 228, 18, '#ffd98a', 'center');
  text(ctx, 'Ember against Vera Frost and Glacier. Draw, guard, freeze, take out —', 640, 272, 16, '#cfe6f5', 'center');
  text(ctx, 'the hammer throws last, and the closest stones to the button score.', 640, 296, 16, '#cfe6f5', 'center');
  const rows = [
    ['DIFFICULTY', ['Club', 'Provincial', 'Champion'][state.match.difficulty - 1], 'click to change · 1 / 2 / 3'],
    ['MATCH', `${state.match.endsTotal} ends`, 'click to change · 4 / 6 / 8'],
    ['FIRST HAMMER', 'GLACIER — you throw first', ''],
  ];
  rows.forEach(([label, value, keys], i) => {
    const y = 348 + i * 44;
    text(ctx, label, 420, y, 15, '#8fc3e8');
    text(ctx, value, 860, y, 17, '#ffffff', 'right');
    if (keys) text(ctx, keys, 860, y + 18, 11, '#6f97b5', 'right');
  });
  ctx.fillStyle = '#c33d2e';
  roundRect(ctx, 520, 492, 240, 56, 12);
  ctx.fill();
  text(ctx, 'TAKE THE ICE', 640, 520, 21, '#ffffff', 'center');
  text(ctx, 'Mouse aims · wheel weight · A/D spin · SPACE or click throws', 640, 560, 13, '#8fc3e8', 'center');
  text(ctx, 'Hold mouse / SPACE while it slides to sweep: farther, and straighter.', 640, 582, 13, '#8fc3e8', 'center');
}

export function drawOverlay(ctx, state) {
  if (state.screen !== 'endScore' && state.screen !== 'matchOver') return;
  ctx.fillStyle = 'rgba(8,22,38,0.55)';
  ctx.fillRect(0, 78, VIEW.width, 564);
  ctx.fillStyle = 'rgba(13,34,54,0.97)';
  roundRect(ctx, 390, 196, 500, 300, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const { match } = state;
  if (state.screen === 'matchOver') {
    const won = match.winner === 'ember';
    text(ctx, won ? 'EMBER TAKES THE BONSPIEL' : 'GLACIER TAKES THE BONSPIEL', 640, 258, 30, won ? TEAMS.ember.ink : TEAMS.glacier.ink, 'center');
    text(ctx, `${match.scores.ember} — ${match.scores.glacier}`, 640, 322, 54, '#ffffff', 'center');
    text(ctx, won ? 'The button was yours all day, skip.' : 'Vera Frost bows, and keeps the trophy shelf.', 640, 376, 16, '#cfe6f5', 'center');
    text(ctx, 'ENTER or click for a rematch · R for the menu', 640, 440, 16, '#ffd98a', 'center');
  } else {
    text(ctx, `END ${match.end} SCORED`, 640, 252, 30, '#ffd98a', 'center');
    text(ctx, state.message || '', 640, 300, 18, '#eaf5fc', 'center');
    text(ctx, `EMBER ${match.scores.ember} — ${match.scores.glacier} GLACIER`, 640, 352, 26, '#ffffff', 'center');
    text(ctx, `${TEAMS[match.hammer].name} holds the hammer next end`, 640, 392, 16, '#cfe6f5', 'center');
    text(ctx, 'Press ENTER or click for the next end', 640, 442, 16, '#ffd98a', 'center');
  }
}

export function drawScene(ctx, state, time) {
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail, state.sweeping, time);
  const counting = countingStones(state.match.stones).stones;
  const sorted = [...state.match.stones].filter((s) => !s.dead)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, counting.includes(stone));
  if (state.screen === 'aim' || state.screen === 'aiAim') {
    const team = state.screen === 'aim' ? 'ember' : 'glacier';
    const atHack = { team, x: SHEET.hackX, y: SHEET.centreY, angle: state.aim.spin * 0.7 };
    drawStone(ctx, atHack, false);
    drawAim(ctx, state.aim, state.prediction, team);
  }
  if (state.screen === 'slide') drawSweepers(ctx, state.delivered, time);
  drawHud(ctx, state);
  drawControls(ctx, state);
  if (state.screen === 'menu') drawMenu(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
  if (state.screen === 'slide' && state.sweeping) {
    text(ctx, 'SWEEP! HARD!', 640, 604, 30, '#c33d2e', 'center');
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,22,38,0.55)';
    ctx.fillRect(0, 78, VIEW.width, 564);
    text(ctx, 'PAUSED', 640, 340, 44, '#ffd98a', 'center');
    text(ctx, 'Press P to resume · R for the menu', 640, 384, 16, '#eaf5fc', 'center');
  }
}

export { distanceToButton };
