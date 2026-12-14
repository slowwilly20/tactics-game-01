// Gong Penjaga — rules engine. Pure logic, no drawing: the same state the
// renderer paints and the screenshot scenes play forward. Deterministic given
// a seed, so a screenshot scene is a real game, never a mock-up.

import { BEATS, COLS, HEROES, MAP, ROWS, SPIRITS, TERRAIN } from './config.js';

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function newGame(seed = 1) {
  const units = [
    ...HEROES.map((h) => ({ ...h, side: 'hero', maxHp: h.hp, cd: 0, alive: true })),
    ...SPIRITS.map((s) => ({ ...s, side: 'spirit', maxHp: s.hp, cd: 0, alive: true })),
  ];
  const state = {
    seed, rng: makeRng(seed), units, round: 1, beat: 0,
    order: [], turnIndex: 0, phase: 'title', // title | play | won | lost
    log: ['Dusk. The spirits come out of the sawah. Hold the gate!'],
    stats: { dealt: 0, taken: 0, felled: 0 },
  };
  startRound(state, true);
  return state;
}

export const living = (state, side) =>
  state.units.filter((u) => u.alive && (!side || u.side === side));
export const unitAt = (state, x, y) =>
  state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const currentUnit = (state) => state.order[state.turnIndex] || null;
export const currentBeat = (state) => BEATS[state.beat % BEATS.length];

export function beatBonus(state, unit) {
  if (unit.side !== 'hero') return { dmg: 0, move: 0 };
  const beat = currentBeat(state);
  if (!beat.classes.includes(unit.cls)) return { dmg: 0, move: 0 };
  return beat.gong ? { dmg: 1, move: 1 } : { dmg: 2, move: 0 };
}

function startRound(state, first = false) {
  if (!first) {
    state.round += 1;
    state.beat += 1;
    const beat = currentBeat(state);
    state.log.push(`— Round ${state.round}: the ${beat.name} sounds. ${beat.note}.`);
  }
  state.order = living(state)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === 'hero' ? -1 : 1));
  state.turnIndex = 0;
  for (const u of state.units) if (u.cd > 0) u.cd -= 1;
  beginTurn(state);
}

function beginTurn(state) {
  const u = currentUnit(state);
  if (!u) return;
  u.moved = false;
  u.acted = false;
}

// Dijkstra over terrain costs; other units block the path, enemies also block
// passing through, allies may be passed but not stopped on.
export function reachable(state, unit) {
  const budget = unit.move + beatBonus(state, unit).move;
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const cost = terrainAt(nx, ny).cost;
      if (!Number.isFinite(cost)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nd = d + cost;
      if (nd > budget) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(state, x, y) && !(x === unit.x && y === unit.y)) continue;
    // Rebuild the path for the slide animation.
    const path = [];
    let cur = k;
    while (cur) {
      const [px, py] = cur.split(',').map(Number);
      path.unshift({ x: px, y: py });
      cur = prev.get(cur);
    }
    tiles.set(k, { x, y, cost: d, path });
  }
  return tiles;
}

// Ranged attacks need a clear line: stones block, sampled along the segment.
export function hasSight(state, from, to) {
  if (manhattan(from, to) <= 1) return true;
  const steps = 24;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(from.x + (to.x - from.x) * t);
    const y = Math.round(from.y + (to.y - from.y) * t);
    if ((x === from.x && y === from.y) || (x === to.x && y === to.y)) continue;
    if (terrainAt(x, y).blocksSight) return false;
  }
  return true;
}

export function attackTargets(state, unit, range = unit.range) {
  return living(state, unit.side === 'hero' ? 'spirit' : 'hero')
    .filter((t) => manhattan(unit, t) <= range && hasSight(state, unit, t));
}

export function damagePreview(state, attacker, defender, base = attacker.atk) {
  let dmg = base + beatBonus(state, attacker).dmg;
  dmg += terrainAt(attacker.x, attacker.y).strike || 0;
  dmg -= defender.def;
  const ground = terrainAt(defender.x, defender.y);
  dmg -= ground.guard || 0;
  // Sawah water only blunts a blow struck from beside it, never a ranged one.
  if (manhattan(attacker, defender) <= 1) dmg -= ground.meleeGuard || 0;
  return Math.max(1, dmg);
}

function dealDamage(state, attacker, defender, amount, events) {
  const dmg = Math.max(1, Math.round(amount));
  defender.hp -= dmg;
  if (attacker.side === 'hero') state.stats.dealt += dmg; else state.stats.taken += dmg;
  events.push({ type: 'hit', unit: defender, from: attacker, amount: dmg });
  if (defender.hp <= 0 && defender.alive) {
    defender.hp = 0;
    defender.alive = false;
    if (defender.side === 'spirit') state.stats.felled += 1;
    events.push({ type: 'fall', unit: defender });
    state.log.push(`${defender.name} falls${defender.boss ? ' — the giant is down!' : ''}.`);
  }
  return dmg;
}

function checkEnd(state) {
  if (living(state, 'spirit').length === 0) state.phase = 'won';
  else if (living(state, 'hero').length === 0) state.phase = 'lost';
  return state.phase !== 'play';
}

export function doMove(state, unit, tile) {
  const events = [{ type: 'move', unit, path: tile.path }];
  unit.x = tile.x; unit.y = tile.y; unit.moved = true;
  return events;
}

export function doAttack(state, unit, target) {
  const events = [];
  // ±1 variance: the preview is the honest centre, the dice lean either way.
  const dmg = Math.max(1, damagePreview(state, unit, target) + Math.floor(state.rng() * 3) - 1);
  state.log.push(`${unit.name} strikes ${target.name} for ${dmg}.`);
  dealDamage(state, unit, target, dmg, events);
  unit.acted = true;
  checkEnd(state);
  return events;
}

// Each guardian's special, resolved by id. Returns events for animation.
export function doSpecial(state, unit, target = null) {
  const events = [];
  unit.cd = unit.special.cooldown;
  unit.acted = true;
  if (unit.id === 'barongan') {
    state.log.push('Barongan roars — the gate itself answers!');
    for (const foe of living(state, 'spirit').filter((f) => manhattan(unit, f) <= 1)) {
      dealDamage(state, unit, foe, damagePreview(state, unit, foe, 4), events);
      if (foe.alive) { // shove one tile away if the ground allows
        const dx = Math.sign(foe.x - unit.x), dy = Math.sign(foe.y - unit.y);
        const nx = foe.x + dx, ny = foe.y + dy;
        if (inBounds(nx, ny) && Number.isFinite(terrainAt(nx, ny).cost) && !unitAt(state, nx, ny)) {
          foe.x = nx; foe.y = ny;
          events.push({ type: 'shove', unit: foe });
        }
      }
    }
  } else if (unit.id === 'penari' && target) {
    state.log.push(`Sari's fans become a cyclone around ${target.name}!`);
    dealDamage(state, unit, target, damagePreview(state, unit, target, 5), events);
    if (target.alive) dealDamage(state, unit, target, damagePreview(state, unit, target, 5), events);
  } else if (unit.id === 'dalang' && target) {
    state.log.push(`Ki Dalang's shadow puppet leaps at ${target.name}!`);
    dealDamage(state, unit, target, damagePreview(state, unit, target, 9), events);
  } else if (unit.id === 'penabuh') {
    state.log.push('Wira strikes the healing gong.');
    for (const ally of living(state, 'hero').filter((a) => manhattan(unit, a) <= 2)) {
      const healed = Math.min(9, ally.maxHp - ally.hp);
      if (healed <= 0) continue; // no empty heal events to animate
      ally.hp += healed;
      events.push({ type: 'heal', unit: ally, amount: healed });
    }
  }
  checkEnd(state);
  return events;
}

export function specialTargets(state, unit) {
  if (unit.cd > 0) return [];
  if (unit.id === 'penari') return attackTargets(state, unit, 2);
  if (unit.id === 'dalang') return attackTargets(state, unit, 4);
  return [];
}
export const specialNeedsTarget = (unit) => unit.id === 'penari' || unit.id === 'dalang';

export function endTurn(state) {
  if (state.phase !== 'play') return;
  do {
    state.turnIndex += 1;
    if (state.turnIndex >= state.order.length) {
      startRound(state);
      return;
    }
  } while (!currentUnit(state).alive);
  beginTurn(state);
}

// Spirit AI: advance on the nearest guardian, prefer finishing the wounded,
// keep ranged spirits at their range, take cover when it is free.
export function spiritTurn(state, unit) {
  const events = [];
  const heroes = living(state, 'hero');
  if (!heroes.length) return events;
  const pickTarget = () =>
    heroes.slice().sort((a, b) =>
      (manhattan(unit, a) - manhattan(unit, b)) || (a.hp - b.hp))[0];

  let target = pickTarget();
  // Already able to strike someone? Stand and strike — never walk away from a
  // guardian in range just because the nearest one is screened by stone.
  const canStrikeNow = heroes.some(
    (h) => manhattan(unit, h) <= unit.range && hasSight(state, unit, h));
  if (!canStrikeNow && (manhattan(unit, target) > unit.range || !hasSight(state, unit, target))) {
    const tiles = [...reachable(state, unit).values()];
    let best = null, bestScore = Infinity;
    for (const tile of tiles) {
      const probe = { ...unit, x: tile.x, y: tile.y };
      const d = manhattan(probe, target);
      const inRange = d <= unit.range && hasSight(state, probe, target);
      const guard = terrainAt(tile.x, tile.y).guard || 0;
      // Ranged spirits dislike standing adjacent; everyone likes cover.
      const score = (inRange ? 0 : 100) + d * 4 - guard * 3
        + (unit.range > 1 && d <= 1 ? 12 : 0) + tile.cost * 0.1;
      if (score < bestScore) { bestScore = score; best = tile; }
    }
    if (best && (best.x !== unit.x || best.y !== unit.y)) events.push(...doMove(state, unit, best));
  }
  target = heroes
    .filter((h) => manhattan(unit, h) <= unit.range && hasSight(state, unit, h))
    .sort((a, b) => a.hp - b.hp)[0];
  if (target && state.phase === 'play') events.push(...doAttack(state, unit, target));
  return events;
}

// A guardian played by the same greedy brain, for screenshot scenes and the
// attract demo: heal when hurt, special when it pays, else strike or advance.
export function heroAutoTurn(state, unit) {
  const events = [];
  if (unit.id === 'penabuh' && unit.cd === 0
      && living(state, 'hero').some((a) => manhattan(unit, a) <= 2 && a.hp <= a.maxHp - 6)) {
    return doSpecial(state, unit);
  }
  if (unit.id === 'barongan' && unit.cd === 0
      && living(state, 'spirit').filter((f) => manhattan(unit, f) <= 1).length >= 2) {
    return doSpecial(state, unit);
  }
  const foes = living(state, 'spirit');
  if (!foes.length) return events;
  let target = attackTargets(state, unit).sort((a, b) => a.hp - b.hp)[0];
  if (!target) {
    const nearest = foes.slice().sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
    const tiles = [...reachable(state, unit).values()];
    let best = null, bestScore = Infinity;
    for (const tile of tiles) {
      const probe = { ...unit, x: tile.x, y: tile.y };
      const d = manhattan(probe, nearest);
      const canHit = d <= unit.range && hasSight(state, probe, nearest);
      const guard = terrainAt(tile.x, tile.y).guard || 0;
      const score = (canHit ? 0 : 100) + d * 4 - guard * 3 + tile.cost * 0.1;
      if (score < bestScore) { bestScore = score; best = tile; }
    }
    if (best && (best.x !== unit.x || best.y !== unit.y)) events.push(...doMove(state, unit, best));
    target = attackTargets(state, unit).sort((a, b) => a.hp - b.hp)[0];
  }
  if (target && state.phase === 'play') {
    if (specialNeedsTarget(unit) && unit.cd === 0 && target.hp > unit.atk + 2) {
      const st = specialTargets(state, unit);
      if (st.includes(target)) { events.push(...doSpecial(state, unit, target)); return events; }
    }
    events.push(...doAttack(state, unit, target));
  }
  return events;
}

export function rating(state) {
  if (state.phase !== 'won') return 0;
  const heroesLeft = living(state, 'hero').length;
  // A normal win takes about ten rounds, so three stars must be earnable:
  // everyone standing, or three standing with a fast finish.
  if (heroesLeft === 4 || (heroesLeft === 3 && state.round <= 9)) return 3;
  if (heroesLeft >= 2) return 2;
  return 1;
}
