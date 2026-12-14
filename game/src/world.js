// Gong Penjaga — the rules engine. Pure logic, no DOM, no timers:
// the browser UI, the screenshot scenes, and the Node balance simulation
// all drive battles through these same functions.

import { BOARD_W, BOARD_H, TERRAIN, MAP_ROWS, BEATS, GUARDIANS, SPIRITS, MAX_ROUNDS, starRating } from './config.js';

export const tileKey = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
export const terrainAt = (x, y) => TERRAIN[MAP_ROWS[y][x]];
export const terrainCodeAt = (x, y) => MAP_ROWS[y][x];

// Deterministic RNG so simulations and screenshot scenes replay identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spawnUnit(def) {
  return {
    ...def,
    maxHp: def.hp,
    alive: true,
    cooldownLeft: 0,
    special: def.special ? { ...def.special } : null,
  };
}

// A fresh battle. `generation` is stamped by the UI on restart so callbacks
// from an older battle can recognize themselves as stale and stand down.
export function createBattle(generation = 0) {
  const units = [...GUARDIANS.map(spawnUnit), ...SPIRITS.map(spawnUnit)];
  const state = {
    generation,
    round: 1,
    units,
    order: [],
    turnIndex: 0,
    over: false,
    winner: null,
    log: [],
  };
  state.order = computeOrder(state);
  return state;
}

export const beatOf = (state) => BEATS[(state.round - 1) % BEATS.length];
export const aliveUnits = (state, side) => state.units.filter((u) => u.alive && (!side || u.side === side));
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const currentUnit = (state) => state.order[state.turnIndex] || null;

// Turn order for a round: fastest first, guardians win ties, then roster order.
export function computeOrder(state) {
  return aliveUnits(state)
    .map((unit, roster) => ({ unit, roster }))
    .sort((a, b) => b.unit.speed - a.unit.speed
      || (a.unit.side === b.unit.side ? a.roster - b.roster : a.unit.side === 'guardian' ? -1 : 1))
    .map((entry) => entry.unit);
}

// Movement points this round: the gong round lifts every guardian by one.
export function movePoints(state, unit) {
  const gongLift = unit.side === 'guardian' && beatOf(state).id === 'gong' ? 1 : 0;
  return unit.move + gongLift;
}

// Dijkstra over terrain costs. Stones and occupied tiles block; the unit's own
// tile is the origin. Returns a Map of tileKey -> {x, y, cost, path}.
export function reachableTiles(state, unit) {
  const budget = movePoints(state, unit);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(tileKey(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    if (node.cost > best.get(tileKey(node.x, node.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = node.x + dx;
      const y = node.y + dy;
      if (!inBounds(x, y)) continue;
      const ground = terrainAt(x, y);
      if (!ground.walkable) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant !== unit) continue;
      const cost = node.cost + ground.moveCost;
      if (cost > budget) continue;
      const key = tileKey(x, y);
      if (best.has(key) && best.get(key).cost <= cost) continue;
      const entry = { x, y, cost, path: [...node.path, { x, y }] };
      best.set(key, entry);
      frontier.push(entry);
    }
  }
  return best;
}

// Line of sight for ranged attacks: stones between the two tiles block it.
// Melee (distance 1) never needs sight.
export function hasLineOfSight(from, to) {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const stepX = x < to.x ? 1 : -1;
  const stepY = y < to.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === to.x && y === to.y) return true;
    if (!(x === from.x && y === from.y) && terrainAt(x, y).blocksSight) return false;
    const twice = 2 * err;
    if (twice > -dy) { err -= dy; x += stepX; }
    if (twice < dx) { err += dx; y += stepY; }
  }
  return true;
}

export function canAttackFrom(state, attacker, defender, fromTile = attacker) {
  if (!defender.alive || defender.side === attacker.side) return false;
  const dist = manhattan(fromTile, defender);
  if (dist < 1 || dist > attacker.range) return false;
  if (dist > 1 && !hasLineOfSight(fromTile, defender)) return false;
  return true;
}

export function attackTargets(state, attacker, fromTile = attacker) {
  return aliveUnits(state).filter((u) => canAttackFrom(state, attacker, u, fromTile));
}

// The one place damage is decided — normal attacks and specials alike.
// Beat bonus (guardians only), pematang high ground, banyan cover, and the
// sawah's melee guard (distance 1 only; ranged shots fly over the water).
export function damagePreview(state, attacker, defender, baseAtk = attacker.atk, fromTile = attacker) {
  let dmg = baseAtk;
  const notes = [];
  if (attacker.side === 'guardian') {
    const beat = beatOf(state);
    if (beat.id === 'gong') { dmg += 1; notes.push('gong +1'); }
    else if (attacker.instrument === beat.id) { dmg += beat.bonus; notes.push(`${beat.name} +${beat.bonus}`); }
  }
  if (terrainAt(fromTile.x, fromTile.y).highGround > 0) { dmg += 1; notes.push('pematang +1'); }
  const defenderGround = terrainAt(defender.x, defender.y);
  if (defenderGround.cover > 0) { dmg -= defenderGround.cover; notes.push(`beringin −${defenderGround.cover}`); }
  if (manhattan(fromTile, defender) <= 1 && defenderGround.meleeGuard > 0) {
    dmg -= defenderGround.meleeGuard;
    notes.push(`sawah −${defenderGround.meleeGuard}`);
  }
  return { damage: Math.max(1, dmg), notes };
}

function pushLog(state, events, text) {
  state.log.push(text);
  events.push({ type: 'log', text });
}

function checkBattleEnd(state, events) {
  if (state.over) return;
  const guardians = aliveUnits(state, 'guardian').length;
  const spirits = aliveUnits(state, 'spirit').length;
  if (spirits === 0 || guardians === 0) {
    state.over = true;
    state.winner = spirits === 0 ? 'guardian' : 'spirit';
    pushLog(state, events, state.winner === 'guardian'
      ? 'The last spirit dissolves into the sawah mist. The gate holds!'
      : 'The last guardian falls. The spirits pour through the gate…');
  }
}

function dealDamage(state, events, attacker, defender, baseAtk, label) {
  const { damage, notes } = damagePreview(state, attacker, defender, baseAtk);
  defender.hp = Math.max(0, defender.hp - damage);
  events.push({
    type: 'hit', attacker: attacker.id, defender: defender.id,
    x: defender.x, y: defender.y, damage, notes, label,
  });
  pushLog(state, events, `${attacker.name} ${label} ${defender.name} for ${damage}${notes.length ? ` (${notes.join(', ')})` : ''}.`);
  if (defender.hp === 0 && defender.alive) {
    defender.alive = false;
    events.push({ type: 'death', unit: defender.id, x: defender.x, y: defender.y, side: defender.side });
    pushLog(state, events, `${defender.name} ${defender.side === 'spirit' ? 'dissolves into mist' : 'falls at the gate'}!`);
  }
  checkBattleEnd(state, events);
  return damage;
}

// Shove a unit one tile directly away from a source tile. A blocked shove
// (stone, body, board edge) slams the unit for 2 extra damage instead.
function shove(state, events, source, unit) {
  if (!unit.alive) return;
  const dx = Math.sign(unit.x - source.x);
  const dy = Math.sign(unit.y - source.y);
  const nx = unit.x + dx;
  const ny = unit.y + dy;
  const blocked = !inBounds(nx, ny) || !terrainAt(nx, ny).walkable || unitAt(state, nx, ny);
  if (blocked) {
    unit.hp = Math.max(0, unit.hp - 2);
    events.push({ type: 'hit', defender: unit.id, x: unit.x, y: unit.y, damage: 2, notes: ['slammed'], label: 'slams' });
    pushLog(state, events, `${unit.name} is slammed against the ground for 2.`);
    if (unit.hp === 0 && unit.alive) {
      unit.alive = false;
      events.push({ type: 'death', unit: unit.id, x: unit.x, y: unit.y, side: unit.side });
      pushLog(state, events, `${unit.name} ${unit.side === 'spirit' ? 'dissolves into mist' : 'falls at the gate'}!`);
    }
    checkBattleEnd(state, events);
    return;
  }
  const from = { x: unit.x, y: unit.y };
  unit.x = nx;
  unit.y = ny;
  events.push({ type: 'shove', unit: unit.id, from, to: { x: nx, y: ny } });
  pushLog(state, events, `${unit.name} is shoved back.`);
}

export function moveUnit(state, unit, dest) {
  const events = [];
  const reach = reachableTiles(state, unit);
  const entry = reach.get(tileKey(dest.x, dest.y));
  if (!entry) return { ok: false, error: `${unit.name} cannot reach that tile.`, events };
  const from = { x: unit.x, y: unit.y };
  unit.x = dest.x;
  unit.y = dest.y;
  events.push({ type: 'move', unit: unit.id, from, to: { x: dest.x, y: dest.y }, path: entry.path });
  if (from.x !== dest.x || from.y !== dest.y) {
    pushLog(state, events, `${unit.name} moves to the ${terrainAt(dest.x, dest.y).name.toLowerCase()}.`);
  }
  return { ok: true, events };
}

export function attackUnit(state, attacker, defender) {
  const events = [];
  if (!canAttackFrom(state, attacker, defender)) {
    const dist = manhattan(attacker, defender);
    const error = dist > attacker.range
      ? `${defender.name} is out of ${attacker.name}'s range (${attacker.range}).`
      : `A stone blocks ${attacker.name}'s sight of ${defender.name}.`;
    return { ok: false, error, events };
  }
  dealDamage(state, events, attacker, defender, attacker.atk, attacker.range > 1 ? 'strikes' : 'hits');
  return { ok: true, events };
}

// Why a special cannot fire right now, or null when it can. The UI asks this
// before spending anything, so a refused special costs no action or cooldown.
export function specialProblem(state, unit) {
  if (!unit.special) return `${unit.name} has no special.`;
  if (unit.cooldownLeft > 0) return `${unit.special.name} is still gathering (${unit.cooldownLeft} round${unit.cooldownLeft > 1 ? 's' : ''}).`;
  const foes = aliveUnits(state).filter((u) => u.side !== unit.side);
  switch (unit.special.id) {
    case 'roar':
      return foes.some((u) => manhattan(unit, u) <= 1)
        ? null
        : 'The roar needs a spirit right beside Barongan — move closer first.';
    case 'cyclone':
      return foes.some((u) => manhattan(unit, u) <= 2)
        ? null
        : 'The cyclone needs a spirit within 2 tiles of Sari.';
    case 'puppet':
      return foes.some((u) => manhattan(unit, u) <= 5 && hasLineOfSight(unit, u))
        ? null
        : 'No spirit within 5 tiles with a clear sight line for the puppet.';
    case 'healing-gong': {
      const wounded = aliveUnits(state, 'guardian')
        .filter((u) => manhattan(unit, u) <= 2 && u.hp < u.maxHp);
      return wounded.length > 0
        ? null
        : 'No wounded guardian within 2 tiles — the healing gong would ring for nobody.';
    }
    default:
      return null;
  }
}

// Targets a targeted special (the puppet) may pick; area specials return [].
export function specialTargets(state, unit) {
  if (!unit.special || unit.special.id !== 'puppet') return [];
  return aliveUnits(state)
    .filter((u) => u.side !== unit.side && manhattan(unit, u) <= 5 && hasLineOfSight(unit, u));
}

export function useSpecial(state, unit, target = null) {
  const events = [];
  const problem = specialProblem(state, unit);
  if (problem) return { ok: false, error: problem, events };
  const foes = aliveUnits(state).filter((u) => u.side !== unit.side);
  events.push({ type: 'special', unit: unit.id, special: unit.special.id, x: unit.x, y: unit.y });
  switch (unit.special.id) {
    case 'roar': {
      pushLog(state, events, `${unit.name} shakes the gate with a roar!`);
      for (const foe of foes.filter((u) => manhattan(unit, u) <= 1)) {
        dealDamage(state, events, unit, foe, unit.atk + 2, 'roars at');
        shove(state, events, unit, foe);
      }
      break;
    }
    case 'cyclone': {
      pushLog(state, events, `${unit.name}'s fans whip up a cyclone!`);
      for (const foe of foes.filter((u) => manhattan(unit, u) <= 2)) {
        dealDamage(state, events, unit, foe, 5, 'cyclones');
        shove(state, events, unit, foe);
      }
      break;
    }
    case 'puppet': {
      const chosen = target && target.alive ? target : specialTargets(state, unit)
        .sort((a, b) => a.hp - b.hp)[0];
      if (!chosen) return { ok: false, error: 'Pick a spirit for the shadow puppet.', events: [] };
      pushLog(state, events, `${unit.name}'s shadow puppet leaps across the screen!`);
      dealDamage(state, events, unit, chosen, unit.atk + 4, 'puppets');
      break;
    }
    case 'healing-gong': {
      pushLog(state, events, `${unit.name} strikes the healing gong.`);
      for (const ally of aliveUnits(state, 'guardian')) {
        if (manhattan(unit, ally) > 2 || ally.hp >= ally.maxHp) continue;
        const healed = Math.min(unit.special.heal, ally.maxHp - ally.hp);
        if (healed <= 0) continue;
        ally.hp += healed;
        events.push({ type: 'heal', unit: ally.id, x: ally.x, y: ally.y, amount: healed });
        pushLog(state, events, `${ally.name} recovers ${healed} HP.`);
      }
      break;
    }
    default:
      return { ok: false, error: 'Unknown special.', events: [] };
  }
  unit.cooldownLeft = unit.special.cooldown;
  return { ok: true, events };
}

export function waitUnit(state, unit) {
  const events = [];
  pushLog(state, events, `${unit.name} holds position and listens to the beat.`);
  events.push({ type: 'wait', unit: unit.id });
  return { ok: true, events };
}

// Advance to the next living unit; wraps into a new round (new beat,
// cooldowns tick) when the order is spent. Returns {unit, newRound}.
export function advanceTurn(state) {
  if (state.over) return { unit: null, newRound: false };
  for (let step = 0; step < state.order.length + 1; step++) {
    state.turnIndex += 1;
    if (state.turnIndex >= state.order.length) {
      state.round += 1;
      state.order = computeOrder(state);
      state.turnIndex = 0;
      for (const unit of aliveUnits(state)) {
        if (unit.cooldownLeft > 0) unit.cooldownLeft -= 1;
      }
      const unit = currentUnit(state);
      return { unit, newRound: true };
    }
    const unit = currentUnit(state);
    if (unit && unit.alive) return { unit, newRound: false };
  }
  return { unit: null, newRound: false };
}

export function battleResult(state) {
  const standing = aliveUnits(state, 'guardian').length;
  return {
    over: state.over,
    winner: state.winner,
    rounds: state.round,
    guardiansStanding: standing,
    spiritsLeft: aliveUnits(state, 'spirit').length,
    stars: state.winner === 'guardian' ? starRating(standing, state.round) : 0,
  };
}

// --- AI ---------------------------------------------------------------------
// One brain for spirits in the real game and for both sides in simulation.
// Rule one: never walk away from a blow you can land right now.
// Rule two: otherwise close on the nearest reachable foe and hit if you arrive.

function bestTargetFrom(state, unit, fromTile, rng) {
  const targets = attackTargets(state, unit, fromTile);
  if (targets.length === 0) return null;
  // Prefer a kill, then the most damage, then the frailest foe; rng breaks ties.
  return targets
    .map((target) => {
      const { damage } = damagePreview(state, unit, target, unit.atk, fromTile);
      const kill = damage >= target.hp ? 100 : 0;
      return { target, score: kill + damage * 2 - target.hp * 0.1 + rng() * 1.5 };
    })
    .sort((a, b) => b.score - a.score)[0].target;
}

function aiSpecialWorthIt(state, unit) {
  if (!unit.special || specialProblem(state, unit)) return false;
  const foes = aliveUnits(state).filter((u) => u.side !== unit.side);
  switch (unit.special.id) {
    case 'roar':
      return foes.filter((u) => manhattan(unit, u) <= 1).length >= 1;
    case 'cyclone':
      return foes.filter((u) => manhattan(unit, u) <= 2).length >= 2
        || foes.some((u) => manhattan(unit, u) <= 2 && u.hp <= 7);
    case 'puppet': {
      const targets = specialTargets(state, unit);
      return targets.some((u) => u.hp <= unit.atk + 6) || targets.length > 0 && unit.cooldownLeft === 0 && state.round >= 3;
    }
    case 'healing-gong': {
      const wounded = aliveUnits(state, 'guardian')
        .filter((u) => manhattan(unit, u) <= 2 && u.hp < u.maxHp);
      const missing = wounded.reduce((sum, u) => sum + (u.maxHp - u.hp), 0);
      return missing >= 8 || wounded.some((u) => u.hp <= 8);
    }
    default:
      return false;
  }
}

export function aiTakeTurn(state, unit, rng = Math.random) {
  const events = [];
  if (state.over || !unit.alive) return events;

  // Specials first when they clearly pay (a roar into a crowd, a needed heal).
  if (unit.side === 'guardian' && aiSpecialWorthIt(state, unit)) {
    const result = useSpecial(state, unit);
    if (result.ok) return [...events, ...result.events];
  }

  // Standing shot: if a foe is in range and sight right now, hit it here.
  const standingTarget = bestTargetFrom(state, unit, unit, rng);
  if (standingTarget) {
    const result = attackUnit(state, unit, standingTarget);
    return [...events, ...result.events];
  }

  // Otherwise move: score every reachable tile by what it enables.
  const foes = aliveUnits(state).filter((u) => u.side !== unit.side);
  if (foes.length === 0) return events;
  const reach = reachableTiles(state, unit);
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const tile of reach.values()) {
    const target = bestTargetFrom(state, unit, tile, rng);
    const nearestFoe = Math.min(...foes.map((foe) => manhattan(tile, foe)));
    const ground = terrainAt(tile.x, tile.y);
    let score = -nearestFoe * 3 + rng() * 0.8;
    if (target) {
      const { damage } = damagePreview(state, unit, target, unit.atk, tile);
      score += 40 + damage * 2 + (damage >= target.hp ? 30 : 0);
    }
    if (ground.highGround > 0) score += 2;
    if (ground.cover > 0) score += 2.5;
    if (terrainCodeAt(tile.x, tile.y) === '.') score -= 1; // sawah is a poor place to be hit
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  if (bestTile.x !== unit.x || bestTile.y !== unit.y) {
    events.push(...moveUnit(state, unit, bestTile).events);
  }

  // After moving, a special may have come into its moment; else attack.
  if (unit.side === 'guardian' && aiSpecialWorthIt(state, unit)) {
    const result = useSpecial(state, unit);
    if (result.ok) return [...events, ...result.events];
  }
  const target = bestTargetFrom(state, unit, unit, rng);
  if (target) {
    events.push(...attackUnit(state, unit, target).events);
  } else if (bestTile.x === unit.x && bestTile.y === unit.y) {
    events.push(...waitUnit(state, unit).events);
  }
  return events;
}

// Auto-vs-auto balance simulation: both sides run aiTakeTurn with a seeded RNG.
// Used by main.ts for the dossier summary and by the balance test.
export function simulateBattle(seed) {
  const rng = mulberry32(seed);
  const state = createBattle(0);
  let guard = 0;
  while (!state.over && state.round <= MAX_ROUNDS && guard < 4000) {
    guard += 1;
    const unit = currentUnit(state);
    if (!unit) break;
    if (unit.alive) aiTakeTurn(state, unit, rng);
    advanceTurn(state);
  }
  if (!state.over) {
    state.over = true;
    state.winner = aliveUnits(state, 'guardian').length >= aliveUnits(state, 'spirit').length
      ? 'guardian' : 'spirit';
  }
  return battleResult(state);
}

export function simulateMany(count = 200, seedStart = 1) {
  let wins = 0;
  let roundsTotal = 0;
  let standingTotal = 0;
  for (let i = 0; i < count; i++) {
    const result = simulateBattle(seedStart + i);
    if (result.winner === 'guardian') wins += 1;
    roundsTotal += result.rounds;
    standingTotal += result.guardiansStanding;
  }
  return {
    battles: count,
    guardianWins: wins,
    winRate: wins / count,
    avgRounds: roundsTotal / count,
    avgGuardiansStanding: standingTotal / count,
  };
}
