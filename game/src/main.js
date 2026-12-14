// Gong Penjaga — entry point: input (mouse + keyboard), the animation queue
// that plays rule events back as motion, spirit turns, and the screenshot
// scenes (?shot=start|play|end) which play real turns through the same rules.

import { COLS, ROWS } from './config.js';
import {
  attackTargets, currentBeat, currentUnit, doAttack, doMove, doSpecial, endTurn,
  heroAutoTurn, living, manhattan, newGame, reachable, specialNeedsTarget,
  specialTargets, spiritTurn, unitAt,
} from './world.js';
import { BOARD, BUTTONS, buttonRect, draw, H, tileCenter, W } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
let state = newGame(seed);
const ui = {
  mode: null, moveTiles: null, targets: null, cursor: null, hoverTile: null,
  inspect: null, floaters: [], particles: [], positions: new Map(),
  flash: null, banner: null, help: false, animating: false,
};
let animQueue = [];
let lastBeat = state.beat;
// Bumped on restart so timers/animation from the old game can never act on
// the new one (a pending spirit turn would otherwise move a ghost unit).
let generation = 0;

function say(msg) { status.textContent = msg; }

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    ui.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      r: 2 + Math.random() * 3.4, color, age: 0, life: 0.55 + Math.random() * 0.4,
    });
  }
}

function floater(unit, textStr, color, big = false) {
  const c = tileCenter(unit.x, unit.y);
  ui.floaters.push({ x: c.x, y: c.y - 52, text: textStr, color, big, age: 0, life: 1.15 });
}

// Play rule events as animation, one at a time; input waits for the queue.
function enqueue(events, done) {
  for (const ev of events) animQueue.push(ev);
  if (done) animQueue.push({ type: 'callback', fn: done });
  pump();
}

function pump() {
  if (ui.animating) return;
  const ev = animQueue.shift();
  if (!ev) { afterQueue(); return; }
  ui.animating = true;
  const gen = generation;
  const finish = (ms) => setTimeout(() => {
    if (gen !== generation) return; // restarted mid-animation: old game is gone
    ui.animating = false; pump();
  }, ms);
  if (ev.type === 'callback') { ev.fn(); finish(10); return; }
  if (ev.type === 'move') {
    sfx.move();
    const path = ev.path.map((p) => tileCenter(p.x, p.y));
    const started = performance.now();
    const stepMs = 130;
    const tick = (now) => {
      if (gen !== generation) return;
      const k = Math.min(1, (now - started) / (stepMs * (path.length - 1 || 1)));
      const seg = Math.min(path.length - 2, Math.floor(k * (path.length - 1)));
      const local = k * (path.length - 1) - seg;
      const a = path[seg] || path[0], b = path[seg + 1] || a;
      ui.positions.set(ev.unit.id, {
        x: a.x + (b.x - a.x) * local,
        y: a.y + (b.y - a.y) * local - Math.sin(local * Math.PI) * 7,
      });
      if (k < 1) requestAnimationFrame(tick);
      else { ui.positions.delete(ev.unit.id); ui.animating = false; pump(); }
    };
    if (path.length > 1) requestAnimationFrame(tick); else finish(30);
    return;
  }
  if (ev.type === 'hit') {
    sfx.hit();
    ui.flash = { unit: ev.unit, k: 1 };
    const c = tileCenter(ev.unit.x, ev.unit.y);
    burst(c.x, c.y - 20, ev.unit.side === 'hero' ? '#ff9a7a' : '#c9a0ff');
    floater(ev.unit, `-${ev.amount}`, ev.unit.side === 'hero' ? '#ff8a6e' : '#ffe27a', ev.amount >= 10);
    setTimeout(() => { ui.flash = null; }, 260);
    finish(430);
    return;
  }
  if (ev.type === 'heal') {
    if (ev.amount > 0) {
      sfx.heal();
      const c = tileCenter(ev.unit.x, ev.unit.y);
      burst(c.x, c.y - 16, '#8ef0b0', 12);
      floater(ev.unit, `+${ev.amount}`, '#8ef0b0');
    }
    finish(300);
    return;
  }
  if (ev.type === 'fall') {
    sfx.fall();
    const c = tileCenter(ev.unit.x, ev.unit.y);
    burst(c.x, c.y - 18, ev.unit.side === 'hero' ? '#f6c453' : '#b48ae0', 30);
    floater(ev.unit, ev.unit.side === 'hero' ? 'FALLEN' : 'FELLED',
      ev.unit.side === 'hero' ? '#ff8a6e' : '#c9a0ff', true);
    finish(560);
    return;
  }
  if (ev.type === 'shove') { finish(220); return; }
  finish(60);
}

function afterQueue() {
  if (state.phase === 'won') { sfx.win(); say('Victory. The gate holds.'); return; }
  if (state.phase === 'lost') { sfx.lose(); say('Defeat. The gate falls.'); return; }
  if (state.beat !== lastBeat) {
    lastBeat = state.beat;
    const beat = currentBeat(state);
    sfx.beat(beat.gong);
    ui.banner = { text: beat.gong ? 'GONG!' : beat.name, sub: beat.note, age: 0, life: 1.7 };
  }
  const cur = currentUnit(state);
  if (state.phase === 'play' && cur && cur.side === 'spirit') {
    say(`${cur.name} moves…`);
    const gen = generation;
    setTimeout(() => {
      if (gen !== generation || currentUnit(state) !== cur) return;
      const events = spiritTurn(state, cur);
      enqueue(events, () => { endTurn(state); });
    }, 420);
  } else if (cur) {
    say(`${cur.name}'s turn. ${cur.moved ? '' : 'Move, '}attack or special.`);
    autoMode();
  }
}

function clearMode() {
  ui.mode = null; ui.moveTiles = null; ui.targets = null;
}

// Sensible default: offer movement first, then targets.
function autoMode() {
  const cur = currentUnit(state);
  clearMode();
  if (!cur || cur.side !== 'hero' || state.phase !== 'play') return;
  ui.cursor = { x: cur.x, y: cur.y };
  if (!cur.moved) setMode('move');
  else if (!cur.acted) setMode('attack');
}

function setMode(mode) {
  const cur = currentUnit(state);
  if (!cur || cur.side !== 'hero' || ui.animating) return;
  // Keyboard 1/2/3 can ask for a spent action the buttons already grey out;
  // say why instead of entering a dead mode with nothing to click.
  if (mode === 'move' && cur.moved) { say(`${cur.name} has already moved.`); autoMode(); return; }
  if (mode === 'attack' && cur.acted) { say(`${cur.name} has already acted.`); autoMode(); return; }
  if (mode === 'special' && (cur.acted || cur.cd > 0)) {
    say(cur.acted ? `${cur.name} has already acted.`
      : `${cur.special.name} is ready in ${cur.cd}.`);
    autoMode(); return;
  }
  clearMode();
  ui.mode = mode;
  if (mode === 'move') ui.moveTiles = reachable(state, cur);
  if (mode === 'attack') {
    ui.targets = attackTargets(state, cur);
    if (!ui.targets.length) {
      say(cur.moved ? `No spirit within ${cur.name}'s reach — Space to wait.`
        : `No spirit within ${cur.name}'s reach yet — move closer.`);
    }
  }
  if (mode === 'special') {
    if (specialNeedsTarget(cur)) ui.targets = specialTargets(state, cur);
    else if (cur.id === 'barongan'
        && !living(state, 'spirit').some((f) => manhattan(cur, f) <= 1)) {
      say('No spirit beside Barongan — the roar is saved.');
      autoMode();
    } else if (cur.id === 'penabuh'
        && !living(state, 'hero').some((a) => manhattan(cur, a) <= 2 && a.hp < a.maxHp)) {
      say('No wounded guardian within reach — the gong is saved.');
      autoMode();
    } else { // instant special: roar / healing gong
      sfx.special();
      enqueue(doSpecial(state, cur), () => autoMode());
      ui.mode = null;
    }
  }
}

function heroActed() {
  const cur = currentUnit(state);
  clearMode();
  if (state.phase !== 'play') { afterQueue(); return; }
  if (cur && cur.moved && cur.acted) {
    endTurn(state);
    afterQueue();
  } else autoMode();
}

function clickTile(x, y) {
  const cur = currentUnit(state);
  const clicked = unitAt(state, x, y);
  if (clicked) ui.inspect = clicked;
  if (!cur || cur.side !== 'hero' || ui.animating || state.phase !== 'play') return;
  if (ui.mode === 'move' && ui.moveTiles && ui.moveTiles.has(`${x},${y}`)) {
    const tile = ui.moveTiles.get(`${x},${y}`);
    if (tile.x === cur.x && tile.y === cur.y) { cur.moved = true; heroActed(); return; }
    enqueue(doMove(state, cur, tile), heroActed);
    clearMode();
    return;
  }
  if ((ui.mode === 'attack' || ui.mode === 'special') && ui.targets) {
    const target = ui.targets.find((t) => t.x === x && t.y === y);
    if (target) {
      if (ui.mode === 'special') sfx.special();
      const events = ui.mode === 'attack' ? doAttack(state, cur, target) : doSpecial(state, cur, target);
      clearMode();
      enqueue(events, heroActed);
      return;
    }
  }
  if (clicked === cur) autoMode();
}

function waitTurn() {
  const cur = currentUnit(state);
  if (!cur || cur.side !== 'hero' || ui.animating || state.phase !== 'play') return;
  state.log.push(`${cur.name} holds position.`);
  clearMode();
  endTurn(state);
  afterQueue();
}

function restart() {
  generation += 1; // orphan every pending timer/animation of the old game
  state = newGame(seed + Math.floor(Math.random() * 1000));
  state.phase = 'play';
  lastBeat = state.beat;
  animQueue = [];
  ui.animating = false;
  ui.banner = null; ui.flash = null; ui.help = false;
  clearMode();
  ui.floaters = []; ui.particles = []; ui.positions.clear(); ui.inspect = null;
  say('A new dusk. Hold the gate!');
  autoMode();
}

function startPlay() {
  if (state.phase !== 'title') return;
  state.phase = 'play';
  sfx.beat(false);
  ui.banner = { text: 'KENONG', sub: currentBeat(state).note, age: 0, life: 1.7 };
  afterQueue();
}

// ---- input ------------------------------------------------------------------

function toCanvas(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (W / rect.width),
    y: (ev.clientY - rect.top) * (H / rect.height),
  };
}
function tileAtPoint(p) {
  const x = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const y = Math.floor((p.y - BOARD.y) / BOARD.tile);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('pointermove', (ev) => {
  ui.hoverTile = tileAtPoint(toCanvas(ev));
});
canvas.addEventListener('pointerdown', (ev) => {
  const p = toCanvas(ev);
  if (state.phase === 'title') { startPlay(); return; }
  if (state.phase === 'won' || state.phase === 'lost') return;
  for (let i = 0; i < BUTTONS.length; i++) {
    const r = buttonRect(i);
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      sfx.select();
      if (BUTTONS[i].id === 'wait') waitTurn(); else setMode(BUTTONS[i].id);
      return;
    }
  }
  const tile = tileAtPoint(p);
  if (tile) { ui.cursor = tile; clickTile(tile.x, tile.y); }
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off' : 'Sound on'); return; }
  if (k === 'h') { ui.help = !ui.help; return; }
  if (k === 'r' && state.phase !== 'title') { restart(); return; }
  if (state.phase === 'title') { if (k === 'enter' || k === ' ') startPlay(); return; }
  if (state.phase !== 'play') return;
  const cur = currentUnit(state);
  if (!ui.cursor && cur) ui.cursor = { x: cur.x, y: cur.y };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ev.preventDefault();
    ui.cursor.x = Math.max(0, Math.min(COLS - 1, ui.cursor.x + moves[k][0]));
    ui.cursor.y = Math.max(0, Math.min(ROWS - 1, ui.cursor.y + moves[k][1]));
    ui.hoverTile = { ...ui.cursor };
    const u = unitAt(state, ui.cursor.x, ui.cursor.y);
    if (u) ui.inspect = u;
  } else if (k === 'enter') {
    clickTile(ui.cursor.x, ui.cursor.y);
  } else if (k === '1') setMode('move');
  else if (k === '2') setMode('attack');
  else if (k === '3') setMode('special');
  else if (k === ' ') { ev.preventDefault(); waitTurn(); }
  else if (k === 'escape') { ui.help = false; autoMode(); }
});

// ---- screenshot scenes --------------------------------------------------------
// ?shot=start|play|end plays real turns with the auto brain, then freezes a
// representative frame: title, mid-battle with highlights, victory.

function playAutoTurns(maxTurns) {
  let guard = 0;
  while (state.phase === 'play' && guard++ < maxTurns) {
    const cur = currentUnit(state);
    if (!cur) break;
    if (cur.side === 'hero') heroAutoTurn(state, cur);
    else spiritTurn(state, cur);
    if (state.phase === 'play') endTurn(state);
  }
}

const shot = params.get('shot');
if (shot === 'start') {
  // Title over the untouched board.
} else if (shot === 'play') {
  state.phase = 'play';
  playAutoTurns(14);
  // Freeze on a guardian's turn with movement offered, if the game allows.
  let guard = 0;
  while (state.phase === 'play' && currentUnit(state)?.side !== 'hero' && guard++ < 12) {
    spiritTurn(state, currentUnit(state));
    if (state.phase === 'play') endTurn(state);
  }
  lastBeat = state.beat;
  autoMode();
  ui.banner = { text: currentBeat(state).gong ? 'GONG!' : currentBeat(state).name,
    sub: currentBeat(state).note, age: 0.55, life: 1.7 };
} else if (shot === 'end') {
  state.phase = 'play';
  playAutoTurns(400);
  if (state.phase === 'play') state.phase = living(state, 'spirit').length === 0 ? 'won' : 'lost';
}

// ---- frame loop ---------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of ui.floaters) f.age += dt;
  ui.floaters = ui.floaters.filter((f) => f.age < f.life);
  for (const p of ui.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
  }
  ui.particles = ui.particles.filter((p) => p.age < p.life);
  if (ui.banner) {
    ui.banner.age += dt;
    if (ui.banner.age >= ui.banner.life) ui.banner = null;
  }
  draw(ctx, state, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
say('Gong Penjaga. Click or press Enter to begin.');
