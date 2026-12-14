// Gong Penjaga — data: terrain, unit rosters, the map, and the gamelan tempo wheel.
// Everything original: a village gate at dusk, its four guardians, and the spirits
// that come out of the rice fields when the last gong sounds.

export const COLS = 11;
export const ROWS = 8;

// Terrain codes used by the map rows below.
//   . grass      cost 1
//   ~ sawah      flooded rice field, cost 2, standing in water blunts melee (-1 damage taken)
//   = pematang   the dry dike path between fields, cost 1, +1 damage dealt from high dry ground
//   T beringin   banyan shade, cost 2, cover: -2 damage taken
//   # batu       stone, impassable, blocks ranged line of sight
//   G gerbang    the split gate the guardians defend, cost 1
export const TERRAIN = {
  '.': { name: 'Grass', cost: 1 },
  '~': { name: 'Sawah', cost: 2, meleeGuard: 1 },
  '=': { name: 'Pematang', cost: 1, strike: 1 },
  T: { name: 'Beringin shade', cost: 2, guard: 2 },
  '#': { name: 'Stone', cost: Infinity, blocksSight: true },
  G: { name: 'Village gate', cost: 1 },
};

export const MAP = [
  '..~~..T..~.',
  '.=~~..#..~~',
  '.=..TT...~.',
  'G=..~~..#..',
  'G=..~~..T..',
  '.=..TT...~.',
  '.=~~..#..~~',
  '..~~..T..~.',
];

// The gamelan tempo wheel. Each round the beat advances one step; guardians whose
// instrument matches the beat strike harder and move farther that round. The big
// gong round empowers everyone a little. Enemies never hear the music.
export const BEATS = [
  { id: 'kenong', name: 'Kenong', note: 'Penari & Dalang +2 damage', classes: ['penari', 'dalang'] },
  { id: 'kempul', name: 'Kempul', note: 'Barongan & Penabuh +2 damage', classes: ['barongan', 'penabuh'] },
  { id: 'gong', name: 'GONG', note: 'All guardians +1 damage, +1 move', classes: ['barongan', 'penari', 'dalang', 'penabuh'], gong: true },
];

// kind drives the drawing; cls ties a guardian to the tempo wheel.
export const HEROES = [
  {
    id: 'barongan', name: 'Barongan', title: 'The Lion Mask', cls: 'barongan', kind: 'barongan',
    hp: 30, atk: 8, def: 3, move: 4, range: 1, speed: 5, x: 1, y: 3,
    special: { name: 'Roar of the Gate', desc: '4 damage to every adjacent spirit, pushes them back', cooldown: 3 },
    color: '#e2483d', trim: '#f6c453',
  },
  {
    id: 'penari', name: 'Sari the Penari', title: 'Fan Dancer', cls: 'penari', kind: 'penari',
    hp: 20, atk: 7, def: 1, move: 6, range: 2, speed: 9, x: 1, y: 2,
    special: { name: 'Fan Cyclone', desc: 'Strike twice at range 2 for 5 each', cooldown: 3 },
    color: '#e5639e', trim: '#ffd9ec',
  },
  {
    id: 'dalang', name: 'Ki Dalang', title: 'Puppet Master', cls: 'dalang', kind: 'dalang',
    hp: 18, atk: 8, def: 0, move: 4, range: 3, speed: 6, x: 1, y: 5,
    special: { name: 'Shadow Puppet', desc: 'A puppet strikes any spirit within 4 for 9', cooldown: 4 },
    color: '#7c5cd6', trim: '#d9ccff',
  },
  {
    id: 'penabuh', name: 'Wira the Penabuh', title: 'Gong Keeper', cls: 'penabuh', kind: 'penabuh',
    hp: 22, atk: 5, def: 2, move: 5, range: 1, speed: 7, x: 1, y: 4,
    special: { name: 'Healing Gong', desc: 'Restore 9 HP to every guardian within 2', cooldown: 3 },
    color: '#2ea8a0', trim: '#c8f4ef',
  },
];

export const SPIRITS = [
  {
    id: 'buto', name: 'Buto Ijo', title: 'The Green Giant', kind: 'buto', boss: true,
    hp: 42, atk: 10, def: 3, move: 3, range: 1, speed: 4, x: 9, y: 3,
    color: '#3f7a3a', trim: '#b7e39a',
  },
  {
    id: 'genderuwo', name: 'Genderuwo', title: 'The Hairy One', kind: 'genderuwo',
    hp: 28, atk: 9, def: 2, move: 4, range: 1, speed: 5, x: 9, y: 5,
    color: '#5a4632', trim: '#c9a87c',
  },
  {
    id: 'kunti', name: 'Kuntilanak', title: 'She Who Laughs', kind: 'kunti',
    hp: 16, atk: 7, def: 0, move: 5, range: 3, speed: 8, x: 10, y: 1,
    color: '#e8e4da', trim: '#9db4c8',
  },
  {
    id: 'leak', name: 'Leak', title: 'The Flying Head', kind: 'leak',
    hp: 15, atk: 9, def: 0, move: 7, range: 1, speed: 10, x: 10, y: 6,
    color: '#c23b4e', trim: '#ffb3ab',
  },
  {
    id: 'pocong', name: 'Pocong', title: 'The Hopping Shroud', kind: 'pocong',
    hp: 20, atk: 7, def: 1, move: 5, range: 1, speed: 6, x: 8, y: 0,
    color: '#d8d2c4', trim: '#8a8272',
  },
  {
    id: 'tuyul', name: 'Tuyul', title: 'The Little Thief', kind: 'tuyul',
    hp: 12, atk: 6, def: 0, move: 6, range: 2, speed: 11, x: 8, y: 7,
    color: '#8fb573', trim: '#e6f2c8',
  },
];

export const TITLE = 'GONG PENJAGA';
export const SUBTITLE = 'Guardians of the Village Gate';
