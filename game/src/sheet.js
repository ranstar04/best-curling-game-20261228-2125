// Sheet geometry and the two rinks' colours. The sheet runs left to right:
// hack at the west end, house at the east end, one centre line between.
export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 44,
  right: 1236,
  top: 92,
  bottom: 632,
  centreY: 362,
  sideTop: 132,
  sideBottom: 592,
  hackX: 150,
  hogNearX: 330,
  hogFarX: 820,
  teeX: 1030,
  backX: 1180,
  house: { x: 1030, y: 362, radii: [150, 100, 52, 20] },
  stoneR: 17,
};

export const TEAMS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    skip: 'You, the skip',
    handle: '#e4572e',
    handleDark: '#a63a1c',
    light: '#ffb59d',
    ink: '#ffd9cc',
  },
  glacier: {
    id: 'glacier',
    name: 'GLACIER',
    skip: 'Vera Frost',
    handle: '#2e7fd9',
    handleDark: '#1c4f8a',
    light: '#a9d4ff',
    ink: '#d3e9ff',
  },
};

export const otherTeam = (team) => (team === 'ember' ? 'glacier' : 'ember');

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.house.x, stone.y - SHEET.house.y);
}

export function inHouse(stone) {
  return distanceToButton(stone) - SHEET.stoneR <= SHEET.house.radii[0];
}

export function inGuardZone(stone) {
  return stone.x > SHEET.hogFarX && stone.x < SHEET.teeX && !inHouse(stone)
    && stone.y > SHEET.sideTop && stone.y < SHEET.sideBottom;
}

export function outOfPlay(stone) {
  const r = SHEET.stoneR;
  return stone.x - r > SHEET.backX
    || stone.y + r < SHEET.sideTop
    || stone.y - r > SHEET.sideBottom
    || stone.x + r < SHEET.left;
}
