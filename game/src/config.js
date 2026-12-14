// Gong Penjaga — static definitions: the board, the ground, and everyone who fights on it.
// Pure data only; world.js turns these definitions into a living battle.

export const BOARD_W = 11;
export const BOARD_H = 8;

// Terrain codes used by the hand-drawn map below.
//   '.' sawah    flooded rice field: slow to cross, blunts melee blows
//   '=' pematang dry dike path: fast footing, +1 damage for whoever stands on it
//   'T' beringin banyan shade: cover, -2 damage taken
//   '#' batu     stone: blocks movement and ranged sight lines
//   'G' gerbang  the split village gate the guardians defend
export const TERRAIN = {
  '.': { name: 'Sawah', moveCost: 2, meleeGuard: 2, cover: 0, highGround: 0, blocksSight: false, walkable: true },
  '=': { name: 'Pematang', moveCost: 1, meleeGuard: 0, cover: 0, highGround: 1, blocksSight: false, walkable: true },
  T: { name: 'Naungan Beringin', moveCost: 1, meleeGuard: 0, cover: 2, highGround: 0, blocksSight: false, walkable: true },
  '#': { name: 'Batu', moveCost: Infinity, meleeGuard: 0, cover: 0, highGround: 0, blocksSight: true, walkable: false },
  G: { name: 'Gerbang Desa', moveCost: 1, meleeGuard: 0, cover: 0, highGround: 0, blocksSight: false, walkable: true },
};

// The battlefield at dusk: a pematang cross through flooded sawah, banyan shade
// in the corners, stones guarding the north approach, the gate at the south edge.
export const MAP_ROWS = [
  '..T..=..T..',
  '....#=#....',
  '.T.#.=...T.',
  '===========',
  '.T...=.#.T.',
  '....#=#....',
  '..T..=..T..',
  '.....G.....',
];

// The gamelan cycle. Each round one instrument sounds; guardians tuned to it
// strike harder, and on the gong round the whole village line surges.
// The spirits never hear the music, so they never gain the bonus.
export const BEATS = [
  { id: 'kenong', name: 'Kenong', bonus: 2, blurb: 'Kenong rings — Barongan and Ki Dalang strike +2.' },
  { id: 'kempul', name: 'Kempul', bonus: 2, blurb: 'Kempul answers — Sari and Wira strike +2.' },
  { id: 'gong', name: 'GONG', bonus: 1, blurb: 'The great GONG — every guardian +1 damage and +1 move.' },
];

// The four guardians of the gate. `instrument` is the beat that empowers them.
export const GUARDIANS = [
  {
    id: 'barongan', name: 'Barongan', title: 'the lion mask', side: 'guardian',
    hp: 34, atk: 9, move: 4, range: 1, speed: 6, instrument: 'kenong',
    x: 5, y: 6, color: '#e2483d', accent: '#ffd166',
    special: {
      id: 'roar', name: 'Gate-Shaking Roar', cooldown: 3,
      blurb: 'Roar: every spirit beside Barongan takes heavy damage and is shoved back a tile.',
    },
  },
  {
    id: 'sari', name: 'Sari', title: 'the fan dancer', side: 'guardian',
    hp: 26, atk: 7, move: 5, range: 2, speed: 9, instrument: 'kempul',
    x: 3, y: 6, color: '#ef7aa5', accent: '#ffe3ee',
    special: {
      id: 'cyclone', name: 'Fan Cyclone', cooldown: 3,
      blurb: 'Cyclone: spirits within 2 tiles are cut by the fans and pushed away.',
    },
  },
  {
    id: 'dalang', name: 'Ki Dalang', title: 'the puppet master', side: 'guardian',
    hp: 24, atk: 8, move: 4, range: 4, speed: 7, instrument: 'kenong',
    x: 7, y: 6, color: '#8a6fd6', accent: '#e6dcff',
    special: {
      id: 'puppet', name: 'Leaping Shadow Puppet', cooldown: 3,
      blurb: 'Shadow puppet: one spirit within 5 tiles takes a crushing blow through the screen.',
    },
  },
  {
    id: 'wira', name: 'Wira', title: 'the gong keeper', side: 'guardian',
    hp: 28, atk: 6, move: 4, range: 2, speed: 5, instrument: 'kempul',
    x: 5, y: 7, color: '#3fa7a0', accent: '#d8fff8',
    special: {
      id: 'healing-gong', name: 'Healing Gong', cooldown: 3, heal: 11,
      blurb: 'Healing gong: wounded guardians within 2 tiles recover 11 HP.',
    },
  },
];

// The six spirits coming down from the rice fields. They have no instrument:
// the music is not for them.
export const SPIRITS = [
  {
    id: 'buto', name: 'Buto Ijo', title: 'the green giant', side: 'spirit',
    hp: 42, atk: 11, move: 3, range: 1, speed: 4, instrument: null,
    x: 5, y: 1, color: '#5da653', accent: '#d9f2c2', boss: true,
  },
  {
    id: 'genderuwo', name: 'Genderuwo', title: 'the hairy one', side: 'spirit',
    hp: 28, atk: 9, move: 4, range: 1, speed: 6, instrument: null,
    x: 3, y: 0, color: '#6b4a35', accent: '#e8c39e',
  },
  {
    id: 'kuntilanak', name: 'Kuntilanak', title: 'the white lady', side: 'spirit',
    hp: 16, atk: 7, move: 5, range: 2, speed: 10, instrument: null,
    x: 7, y: 0, color: '#e9e4da', accent: '#3a3a44',
  },
  {
    id: 'leak', name: 'Leak', title: 'the flying head', side: 'spirit',
    hp: 15, atk: 7, move: 4, range: 3, speed: 8, instrument: null,
    x: 5, y: 0, color: '#c94f6d', accent: '#ffd9e2',
  },
  {
    id: 'pocong', name: 'Pocong', title: 'the shrouded hopper', side: 'spirit',
    hp: 20, atk: 8, move: 3, range: 1, speed: 5, instrument: null,
    x: 2, y: 1, color: '#cfd8c9', accent: '#5c6656',
  },
  {
    id: 'tuyul', name: 'Tuyul', title: 'the little thief', side: 'spirit',
    hp: 12, atk: 6, move: 6, range: 1, speed: 11, instrument: null,
    x: 8, y: 1, color: '#d9a05b', accent: '#fff0d6',
  },
];

export const MAX_ROUNDS = 40;

// Star rating for a won battle: flawless and fast is three stars.
export function starRating(guardiansStanding, roundsUsed) {
  if (guardiansStanding >= 4) return 3;
  if (guardiansStanding === 3 && roundsUsed <= 9) return 3;
  if (guardiansStanding >= 2) return 2;
  return 1;
}
