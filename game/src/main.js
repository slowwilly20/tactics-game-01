// Gong Penjaga — browser controller: input, turn flow, panels, and effects.
// All rules live in world.js; this file only asks the engine what is legal
// and shows the answer. A generation token guards every timer and animation
// so a restart can never be haunted by the previous battle's callbacks.

import {
  createBattle, currentUnit, advanceTurn, beatOf, reachableTiles, attackTargets,
  damagePreview, moveUnit, attackUnit, useSpecial, waitUnit, specialProblem,
  specialTargets, aiTakeTurn, battleResult, unitAt, aliveUnits, mulberry32,
  movePoints, tileKey, manhattan, terrainAt,
} from './world.js';
import { drawScene, TILE } from './render.js';
import {
  unlockAudio, toggleMuted, isMuted, playBeat, playHit, playSpecial,
  playHeal, playDeath, playSelect, playVictory, playDefeat,
} from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

const shotMode = new URLSearchParams(location.search).get('shot');

let generation = 0;
let state = createBattle(0);
let phase = 'title'; // title | playing | over
let mode = null; // move | attack | special
let hasMoved = false;
let hasActed = false;
let reach = null;
let targets = [];
let cursor = { x: 5, y: 6 };
let hover = null;
let inspected = null;
let busy = false;
let logShown = 0;
let floaters = [];
let particles = [];
const offsets = new Map();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const activeUnit = () => currentUnit(state);
const isGuardianTurn = () => phase === 'playing' && !state.over
  && activeUnit() && activeUnit().side === 'guardian' && activeUnit().alive;

// --- Panels -----------------------------------------------------------------

function setMessage(text, warn = false) {
  const el = $('message');
  el.textContent = text;
  el.classList.toggle('warn', warn);
}

function showBanner(text, gen = generation) {
  const banner = $('banner');
  banner.textContent = text;
  banner.classList.add('show');
  setTimeout(() => {
    if (gen === generation) banner.classList.remove('show');
  }, 1500);
}

function syncLog() {
  const logEl = $('log');
  while (logShown < state.log.length) {
    const line = document.createElement('div');
    line.textContent = state.log[logShown];
    logEl.appendChild(line);
    logShown += 1;
  }
  logEl.scrollTop = logEl.scrollHeight;
}

function syncBeatPanel() {
  const beat = beatOf(state);
  $('round-label').textContent = `Round ${state.round}`;
  $('beat-name').textContent = beat.name;
  [...$('beat-dots').children].forEach((dot, i) => {
    dot.classList.toggle('on', i === (state.round - 1) % 3);
  });
}

function syncTurnOrder() {
  const wrap = $('turn-order');
  wrap.innerHTML = '';
  state.order.forEach((unit, index) => {
    const chip = document.createElement('span');
    chip.className = `chip ${unit.side}`;
    if (index === state.turnIndex && !state.over) chip.classList.add('active');
    if (index < state.turnIndex || !unit.alive) chip.classList.add('done');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = unit.color;
    chip.append(dot, document.createTextNode(unit.alive ? unit.name : `${unit.name} ✝`));
    wrap.appendChild(chip);
  });
}

function describeTerrain(unit) {
  const ground = terrainAt(unit.x, unit.y);
  const notes = {
    Sawah: 'standing in sawah — melee blows against them are blunted by 2.',
    Pematang: 'on the pematang — +1 damage from dry high ground.',
    'Naungan Beringin': 'in banyan shade — cover, −2 damage taken.',
    'Gerbang Desa': 'at the village gate itself.',
    Batu: 'on stone.',
  };
  return `${unit.name} is ${notes[ground.name] || `on ${ground.name}.`}`;
}

function syncUnitCard() {
  const unit = inspected && inspected.alive ? inspected : activeUnit();
  if (!unit) return;
  const beat = beatOf(state);
  $('unit-name').textContent = unit.name;
  $('unit-name').style.color = unit.color === '#e9e4da' ? '#fff6e0' : unit.color;
  $('unit-title').textContent = unit.title;
  $('unit-beat').textContent = unit.side === 'spirit'
    ? 'deaf to the music'
    : beat.id === 'gong'
      ? 'GONG: +1 dmg, +1 move'
      : unit.instrument === beat.id
        ? `${beat.name}: +${beat.bonus} damage`
        : `tuned to ${unit.instrument}`;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  const fill = $('unit-hp-fill');
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle('low', frac <= 0.3);
  $('unit-hp-text').textContent = `HP ${unit.hp} / ${unit.maxHp}${unit.boss ? ' · BOSS' : ''}`;
  $('stat-atk').textContent = unit.atk;
  $('stat-move').textContent = movePoints(state, unit);
  $('stat-range').textContent = unit.range;
  $('stat-speed').textContent = unit.speed;
  $('unit-special').innerHTML = unit.special
    ? `<b>${unit.special.name}</b>${unit.cooldownLeft > 0 ? ` (ready in ${unit.cooldownLeft})` : ' (ready)'} — ${unit.special.blurb}`
    : 'No special — it simply comes for the gate.';
  $('unit-terrain').textContent = describeTerrain(unit);
}

function syncActions() {
  const unit = activeUnit();
  const mine = isGuardianTurn() && !busy;
  $('act-move').disabled = !(mine && !hasMoved);
  $('act-attack').disabled = !(mine && !hasActed);
  $('act-special').disabled = !(mine && !hasActed && unit && unit.special);
  $('act-wait').disabled = !mine;
  $('act-move').classList.toggle('mode-on', mode === 'move');
  $('act-attack').classList.toggle('mode-on', mode === 'attack');
  $('act-special').classList.toggle('mode-on', mode === 'special');
  $('act-special').textContent = unit && unit.special
    ? `3 · ${unit.special.name}${unit.cooldownLeft > 0 ? ` (${unit.cooldownLeft})` : ''}`
    : '3 · Special';
}

function syncPanels() {
  syncBeatPanel();
  syncTurnOrder();
  syncUnitCard();
  syncActions();
  syncLog();
}

// --- Effects ----------------------------------------------------------------

function burst(x, y, color, count = 16, speed = 2.6) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random()) * speed;
    particles.push({
      x: x * TILE + TILE / 2, y: y * TILE + TILE / 2,
      vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 1.2,
      radius: 2 + Math.random() * 3.4, color, life: 1,
    });
  }
}

function floater(x, y, text, color) {
  floaters.push({
    x: x * TILE + TILE / 2, y: y * TILE + 6, text, color,
    life: shotMode ? 999 : 1.35,
  });
}

async function animateOffset(unitId, from, to, gen, ms = 240) {
  const start = performance.now();
  const dx = (from.x - to.x) * TILE;
  const dy = (from.y - to.y) * TILE;
  while (performance.now() - start < ms) {
    if (gen !== generation) return;
    const t = (performance.now() - start) / ms;
    const ease = 1 - (1 - t) * (1 - t);
    offsets.set(unitId, { x: dx * (1 - ease), y: dy * (1 - ease) });
    await sleep(16);
  }
  offsets.delete(unitId);
}

// Play a batch of engine events as sound, floaters, and motion.
async function presentEvents(events, gen) {
  for (const event of events) {
    if (gen !== generation) return;
    if (event.type === 'move') {
      await animateOffset(event.unit, event.from, event.to, gen, 200 + event.path.length * 45);
    } else if (event.type === 'shove') {
      await animateOffset(event.unit, event.from, event.to, gen, 190);
    } else if (event.type === 'hit') {
      floater(event.x, event.y, `−${event.damage}`, event.damage >= 11 ? '#ffd166' : '#ff8a7a');
      burst(event.x, event.y, '#ffb199', event.damage >= 11 ? 22 : 13);
      playHit(event.damage >= 11);
      await sleep(300);
    } else if (event.type === 'heal') {
      floater(event.x, event.y, `+${event.amount}`, '#8fe063');
      burst(event.x, event.y, '#b8ffb0', 14, 1.8);
      playHeal();
      await sleep(280);
    } else if (event.type === 'death') {
      burst(event.x, event.y, event.side === 'spirit' ? '#d9c8f5' : '#ffd166', 30, 3.4);
      playDeath(event.side === 'spirit');
      await sleep(420);
    } else if (event.type === 'special') {
      playSpecial(event.special);
      burst(event.x, event.y, '#d9a8ff', 18, 2.2);
      await sleep(240);
    }
    syncPanels();
  }
}

// --- Turn flow --------------------------------------------------------------

function refreshModeTargets() {
  const unit = activeUnit();
  reach = null;
  targets = [];
  if (!unit || !isGuardianTurn()) return;
  if (mode === 'move' && !hasMoved) reach = reachableTiles(state, unit);
  if (mode === 'attack' && !hasActed) targets = attackTargets(state, unit);
  if (mode === 'special' && !hasActed) targets = specialTargets(state, unit);
}

function setMode(next) {
  if (!isGuardianTurn() || busy) return;
  const unit = activeUnit();
  mode = next;
  refreshModeTargets();
  if (mode === 'attack' && targets.length === 0) {
    const foes = aliveUnits(state, 'spirit');
    const nearest = foes.sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
    const dist = nearest ? manhattan(unit, nearest) : 0;
    setMessage(nearest && dist <= unit.range
      ? `No clear shot — a stone blocks ${unit.name}'s sight. Move to a new angle, or wait.`
      : `No spirit within ${unit.name}'s range ${unit.range} (nearest is ${dist} tiles away). Move closer first.`, true);
  } else if (mode === 'move') {
    setMessage(hasActed
      ? `${unit.name} has struck — now reposition, or press Space to end the turn.`
      : `Move ${unit.name} (blue tiles), then attack or use a special.`);
  } else if (mode === 'attack') {
    const hints = targets.map((t) => {
      const { damage, notes } = damagePreview(state, unit, t);
      return `${t.name} −${damage}${notes.length ? ` (${notes.join(', ')})` : ''}`;
    });
    setMessage(`Strike: ${hints.join(' · ')}`);
  } else if (mode === 'special') {
    setMessage(targets.length > 0
      ? `Choose a spirit for ${unit.special.name}.`
      : unit.special.blurb);
  }
  syncPanels();
}

function beginGuardianTurn() {
  hasMoved = false;
  hasActed = false;
  inspected = null;
  const unit = activeUnit();
  cursor = { x: unit.x, y: unit.y };
  setMode('move');
}

async function finishBattle(gen) {
  phase = 'over';
  mode = null;
  const result = battleResult(state);
  const won = result.winner === 'guardian';
  $('end-title').textContent = won ? 'THE GATE HOLDS' : 'THE GATE FALLS';
  $('end-title').classList.toggle('defeat', !won);
  $('end-stars').innerHTML = won
    ? '★★★'.slice(0, result.stars) + `<span class="dim">${'★★★'.slice(result.stars)}</span>`
    : '';
  $('end-text').textContent = won
    ? `All six spirits dissolve into the mist in round ${result.rounds}, with ${result.guardiansStanding} of 4 guardians still standing. The gamelan settles back into the night.`
    : `The spirits pour through the split gate in round ${result.rounds}. Somewhere in the dark, the gong sounds for nobody.`;
  await sleep(650);
  if (gen !== generation) return;
  $('end-screen').hidden = false;
  if (won) playVictory(); else playDefeat();
  syncPanels();
}

// Run spirit turns (and round changes) until a guardian is up or it ends.
async function processTurns(gen) {
  busy = true;
  syncPanels();
  while (gen === generation && !state.over) {
    const unit = activeUnit();
    if (!unit) break;
    if (unit.side === 'guardian') {
      busy = false;
      beginGuardianTurn();
      syncPanels();
      return;
    }
    inspected = unit;
    setMessage(`${unit.name} ${unit.title} moves…`);
    syncPanels();
    await sleep(430);
    if (gen !== generation) return;
    const events = aiTakeTurn(state, unit, Math.random);
    await presentEvents(events, gen);
    if (gen !== generation) return;
    if (state.over) break;
    const step = advanceTurn(state);
    if (step.newRound && !state.over) await announceRound(gen);
  }
  busy = false;
  if (gen === generation && state.over) await finishBattle(gen);
  syncPanels();
}

async function announceRound(gen) {
  const beat = beatOf(state);
  state.log.push(`— Round ${state.round}: ${beat.blurb}`);
  showBanner(beat.id === 'gong' ? '♪ GONG ♪' : `♪ ${beat.name} ♪`, gen);
  playBeat(beat.id);
  syncPanels();
  await sleep(620);
}

async function endGuardianTurn(gen) {
  mode = null;
  reach = null;
  targets = [];
  if (state.over) {
    await finishBattle(gen);
    return;
  }
  const step = advanceTurn(state);
  if (step.newRound && !state.over) await announceRound(gen);
  await processTurns(gen);
}

async function afterGuardianAction(gen) {
  syncPanels();
  if (state.over) {
    await finishBattle(gen);
    return;
  }
  if (hasActed && hasMoved) {
    await endGuardianTurn(gen);
  } else if (hasActed && !hasMoved) {
    setMode('move');
  } else if (hasMoved && !hasActed) {
    const unit = activeUnit();
    setMode(attackTargets(state, unit).length > 0 ? 'attack' : 'move');
    if (mode === 'move') {
      setMessage(`No spirit in ${unit.name}'s range from here — use a special, or Space to wait.`, true);
      mode = null;
      refreshModeTargets();
      syncPanels();
    }
  }
}

async function doMove(dest) {
  const gen = generation;
  const unit = activeUnit();
  busy = true;
  const result = moveUnit(state, unit, dest);
  if (!result.ok) {
    busy = false;
    setMessage(result.error, true);
    return;
  }
  hasMoved = true;
  cursor = { x: dest.x, y: dest.y };
  playSelect();
  await presentEvents(result.events, gen);
  busy = false;
  if (gen === generation) await afterGuardianAction(gen);
}

async function doAttack(defender) {
  const gen = generation;
  const unit = activeUnit();
  busy = true;
  const result = attackUnit(state, unit, defender);
  if (!result.ok) {
    busy = false;
    setMessage(result.error, true);
    syncPanels();
    return;
  }
  hasActed = true;
  mode = null;
  targets = [];
  await presentEvents(result.events, gen);
  busy = false;
  if (gen === generation) await afterGuardianAction(gen);
}

async function doSpecial(target = null) {
  const gen = generation;
  const unit = activeUnit();
  // Refused specials spend nothing: no action, no cooldown.
  const problem = specialProblem(state, unit);
  if (problem) {
    setMessage(problem, true);
    syncPanels();
    return;
  }
  if (unit.special.id === 'puppet' && !target) {
    setMode('special');
    return;
  }
  busy = true;
  const result = useSpecial(state, unit, target);
  if (!result.ok) {
    busy = false;
    setMessage(result.error, true);
    syncPanels();
    return;
  }
  hasActed = true;
  mode = null;
  targets = [];
  await presentEvents(result.events, gen);
  busy = false;
  if (gen === generation) await afterGuardianAction(gen);
}

async function doWait() {
  if (!isGuardianTurn() || busy) return;
  const gen = generation;
  const unit = activeUnit();
  if (!hasActed) {
    const result = waitUnit(state, unit);
    await presentEvents(result.events, gen);
  }
  if (gen === generation) await endGuardianTurn(gen);
}

function startBattle() {
  generation += 1;
  const gen = generation;
  state = createBattle(gen);
  phase = 'playing';
  mode = null;
  hasMoved = false;
  hasActed = false;
  reach = null;
  targets = [];
  inspected = null;
  busy = false;
  logShown = 0;
  floaters = [];
  particles = [];
  offsets.clear();
  $('log').innerHTML = '';
  $('end-screen').hidden = true;
  $('title-screen').hidden = true;
  state.log.push('Dusk. Six spirits come down from the sawah toward the split gate.');
  state.log.push(`— Round 1: ${beatOf(state).blurb}`);
  showBanner('♪ Kenong ♪', gen);
  playBeat('kenong');
  syncPanels();
  processTurns(gen);
}

// --- Input ------------------------------------------------------------------

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE);
  const y = Math.floor((event.clientY - rect.top) / TILE);
  if (x < 0 || y < 0 || x >= 11 || y >= 8) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  hover = tileFromEvent(event);
  if (hover) {
    const unit = unitAt(state, hover.x, hover.y);
    if (unit) inspected = unit;
    syncUnitCard();
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; });

canvas.addEventListener('click', (event) => {
  unlockAudio();
  const tile = tileFromEvent(event);
  if (!tile || phase !== 'playing' || busy || state.over) return;
  cursor = tile;
  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked) inspected = clicked;
  if (!isGuardianTurn()) { syncPanels(); return; }
  if (mode === 'move' && !hasMoved && reach && reach.has(tileKey(tile.x, tile.y))
      && !(tile.x === activeUnit().x && tile.y === activeUnit().y)) {
    doMove(tile);
  } else if (mode === 'attack' && clicked && targets.includes(clicked)) {
    doAttack(clicked);
  } else if (mode === 'special' && clicked && targets.includes(clicked)) {
    doSpecial(clicked);
  } else if (clicked === activeUnit()) {
    setMode(hasMoved ? 'attack' : 'move');
  } else {
    syncPanels();
  }
});

document.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === 'm') { syncSoundButton(toggleMuted()); return; }
  if (key === 'r') { startBattle(); return; }
  if (key === 'h') { toggleHelp(); return; }
  if (phase === 'title' && (key === 'enter' || key === ' ')) { startBattle(); return; }
  if (phase !== 'playing' || busy || state.over) return;
  const moves = {
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  };
  if (moves[key]) {
    event.preventDefault();
    const [dx, dy] = moves[key];
    cursor = {
      x: Math.min(10, Math.max(0, cursor.x + dx)),
      y: Math.min(7, Math.max(0, cursor.y + dy)),
    };
    const unit = unitAt(state, cursor.x, cursor.y);
    if (unit) inspected = unit;
    syncPanels();
  } else if (key === '1') setMode('move');
  else if (key === '2') setMode('attack');
  else if (key === '3') doSpecial();
  else if (key === ' ') { event.preventDefault(); doWait(); }
  else if (key === 'escape') {
    mode = null;
    refreshModeTargets();
    setMessage('Cancelled. Choose Move, Attack, Special, or Wait.');
    syncPanels();
  } else if (key === 'enter') {
    if (!isGuardianTurn()) return;
    const clicked = unitAt(state, cursor.x, cursor.y);
    if (mode === 'move' && !hasMoved && reach && reach.has(tileKey(cursor.x, cursor.y))
        && !(cursor.x === activeUnit().x && cursor.y === activeUnit().y)) doMove(cursor);
    else if (mode === 'attack' && clicked && targets.includes(clicked)) doAttack(clicked);
    else if (mode === 'special' && clicked && targets.includes(clicked)) doSpecial(clicked);
  }
});

function toggleHelp() {
  const help = $('help-screen');
  help.hidden = !help.hidden;
}

function syncSoundButton(mutedNow = isMuted()) {
  $('btn-sound').textContent = mutedNow ? 'Sound: off' : 'Sound: on';
}

$('btn-start').addEventListener('click', () => { unlockAudio(); startBattle(); });
$('btn-again').addEventListener('click', () => { unlockAudio(); startBattle(); });
$('btn-restart').addEventListener('click', () => { unlockAudio(); startBattle(); });
$('btn-help').addEventListener('click', () => { unlockAudio(); toggleHelp(); });
$('btn-help-close').addEventListener('click', toggleHelp);
$('btn-sound').addEventListener('click', () => { unlockAudio(); syncSoundButton(toggleMuted()); });
$('act-move').addEventListener('click', () => { unlockAudio(); setMode('move'); });
$('act-attack').addEventListener('click', () => { unlockAudio(); setMode('attack'); });
$('act-special').addEventListener('click', () => { unlockAudio(); doSpecial(); });
$('act-wait').addEventListener('click', () => { unlockAudio(); doWait(); });

// --- Render loop --------------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  for (const particle of particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.05;
    particle.life -= dt * 1.4;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const item of floaters) {
    if (item.life < 100) {
      item.y -= dt * 34;
      item.life -= dt;
    }
  }
  floaters = floaters.filter((f) => f.life > 0);
  const focus = hover || cursor;
  let pathPreview = null;
  if (mode === 'move' && reach && focus) {
    const entry = reach.get(tileKey(focus.x, focus.y));
    if (entry) pathPreview = entry.path;
  }
  drawScene(ctx, {
    state, mode, reach, targets, cursor, hover, pathPreview,
    activeId: activeUnit() ? activeUnit().id : null,
    floaters, particles, offsets, time: now,
  });
  requestAnimationFrame(frame);
}

// --- Screenshot scenes (?shot=start|play|end) ---------------------------------
// Real battles driven through the same engine, frozen at a readable moment.

function setupShot(kind) {
  $('banner').style.transition = 'none';
  generation += 1;
  state = createBattle(generation);
  phase = 'playing';
  logShown = 0;
  $('log').innerHTML = '';
  $('title-screen').hidden = true;
  state.log.push('Dusk. Six spirits come down from the sawah toward the split gate.');
  state.log.push(`— Round 1: ${beatOf(state).blurb}`);

  if (kind === 'start') {
    const sari = state.units.find((u) => u.id === 'sari');
    state.turnIndex = state.order.indexOf(sari);
    inspected = sari;
    cursor = { x: sari.x, y: sari.y };
    hasMoved = false; hasActed = false;
    mode = 'move';
    reach = reachableTiles(state, sari);
    setMessage('Move Sari (blue tiles), then attack or use a special. Kenong empowers Barongan & Ki Dalang this round.');
    showBanner('♪ Kenong ♪');
  } else if (kind === 'play') {
    const rng = mulberry32(20261214);
    // One full round of real AI turns, then freeze on a guardian decision.
    let guard = 0;
    while (state.round <= 1 && !state.over && guard < 200) {
      guard += 1;
      const unit = activeUnit();
      if (unit && unit.alive) aiTakeTurn(state, unit, rng);
      advanceTurn(state);
    }
    while (!state.over && activeUnit() && activeUnit().side !== 'guardian') {
      aiTakeTurn(state, activeUnit(), rng);
      advanceTurn(state);
    }
    const unit = activeUnit();
    inspected = unit;
    cursor = { x: unit.x, y: unit.y };
    hasMoved = false; hasActed = false;
    mode = 'move';
    reach = reachableTiles(state, unit);
    targets = attackTargets(state, unit);
    setMessage(targets.length > 0
      ? `Move ${unit.name} (blue tiles) or strike ${targets.map((t) => `${t.name} −${damagePreview(state, unit, t).damage}`).join(' · ')}.`
      : `Move ${unit.name} (blue tiles), then attack or use a special.`);
    showBanner(beatOf(state).id === 'gong' ? '♪ GONG ♪' : `♪ ${beatOf(state).name} ♪`);
    const hurt = aliveUnits(state, 'spirit')[0];
    if (hurt) floater(hurt.x, hurt.y, '−9', '#ffd166');
  } else if (kind === 'end') {
    // Replay whole battles until one ends in a guardian victory, then freeze it.
    for (let seed = 7; seed < 400 && !state.over; seed++) {
      state = createBattle(generation);
      const rng = mulberry32(seed);
      let guard = 0;
      while (!state.over && state.round <= 40 && guard < 2000) {
        guard += 1;
        const unit = activeUnit();
        if (unit && unit.alive) aiTakeTurn(state, unit, rng);
        advanceTurn(state);
      }
      if (state.winner !== 'guardian' || aliveUnits(state, 'guardian').length < 2) state.over = false;
    }
    // Show the whole roster in the turn order, fallen and standing alike.
    state.order = [...state.units].sort((a, b) => b.speed - a.speed);
    state.turnIndex = state.order.length;
    phase = 'over';
    mode = null;
    const result = battleResult(state);
    $('end-title').textContent = 'THE GATE HOLDS';
    $('end-stars').innerHTML = '★★★'.slice(0, result.stars)
      + `<span class="dim">${'★★★'.slice(result.stars)}</span>`;
    $('end-text').textContent = `All six spirits dissolve into the mist in round ${result.rounds}, with ${result.guardiansStanding} of 4 guardians still standing. The gamelan settles back into the night.`;
    $('end-screen').hidden = false;
    inspected = aliveUnits(state, 'guardian')[0] || state.units[0];
    setMessage('The gate holds. Guard again?');
  }
  syncPanels();
}

if (shotMode) setupShot(shotMode);
else syncPanels();
syncSoundButton();
requestAnimationFrame(frame);
