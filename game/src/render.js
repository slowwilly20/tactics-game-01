// Gong Penjaga — canvas renderer. Dusk over the sawah: flooded fields mirror
// the sky, the split gate glows with lanterns, guardians are painted figures
// with headdresses, spirits are shadows with lit eyes. All procedural.

import { COLS, MAP, ROWS, SUBTITLE, TITLE } from './config.js';
import { beatBonus, currentBeat, currentUnit, living, rating, terrainAt } from './world.js';

export const W = 1280, H = 800;
export const BOARD = { x: 28, y: 108, tile: 76 };
BOARD.w = COLS * BOARD.tile;
BOARD.h = ROWS * BOARD.tile;
export const PANEL = { x: BOARD.x + BOARD.w + 20, y: 108, w: W - (BOARD.x + BOARD.w + 20) - 24, h: BOARD.h };

export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});

// Deterministic per-tile decoration so the fields do not shimmer between frames.
function hash(x, y, n = 0) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, { size = 16, color = '#f3ead8', bold = false, align = 'left', font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700 ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1c2340');
  sky.addColorStop(0.45, '#3a2b52');
  sky.addColorStop(0.75, '#7a3b4d');
  sky.addColorStop(1, '#2a1e2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Stars fading toward the horizon, a low moon, distant volcano silhouette.
  for (let i = 0; i < 90; i++) {
    const sx = hash(i, 7) * W, sy = hash(i, 13) * 300;
    ctx.globalAlpha = 0.25 + 0.55 * hash(i, 21) * (0.7 + 0.3 * Math.sin(t / 900 + i));
    ctx.fillStyle = '#ffeecf';
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  const moon = ctx.createRadialGradient(1086, 54, 6, 1086, 54, 64);
  moon.addColorStop(0, 'rgba(255,240,200,0.95)');
  moon.addColorStop(0.35, 'rgba(255,230,180,0.35)');
  moon.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(1014, 0, 150, 130);
  ctx.fillStyle = '#f7e8c3';
  ctx.beginPath(); ctx.arc(1086, 54, 21, 0, Math.PI * 2); ctx.fill();
  // Distant volcano silhouettes along the horizon band.
  ctx.fillStyle = 'rgba(28,24,52,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 108); ctx.lineTo(210, 108); ctx.lineTo(330, 52); ctx.lineTo(440, 108);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(660, 108); ctx.lineTo(800, 108); ctx.lineTo(900, 62); ctx.lineTo(990, 108);
  ctx.closePath(); ctx.fill();
}

function drawTile(ctx, x, y, t) {
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, s = BOARD.tile;
  const code = MAP[y][x];
  const checker = (x + y) % 2 === 0;
  if (code === '~') {
    const g = ctx.createLinearGradient(px, py, px, py + s);
    g.addColorStop(0, checker ? '#2e6f79' : '#2a6572');
    g.addColorStop(1, checker ? '#1f4d5c' : '#1c4654');
    ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
    // Sunset reflection streaks + rice seedlings in rows.
    ctx.fillStyle = 'rgba(255,170,110,0.20)';
    for (let i = 0; i < 3; i++) {
      const ry = py + 10 + hash(x, y, i) * (s - 20);
      ctx.fillRect(px + 6 + hash(x, y, i + 9) * 30, ry, 22 + hash(x, y, i + 4) * 26, 2.5);
    }
    ctx.strokeStyle = 'rgba(140,220,150,0.85)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const gx = px + 12 + c * 17 + hash(x * 4 + c, y * 3 + r) * 5;
      const gy = py + 16 + r * 22;
      const sway = Math.sin(t / 700 + gx * 0.05) * 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + sway, gy - 8, gx + sway - 3, gy - 13);
      ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + sway + 2, gy - 8, gx + sway + 5, gy - 12);
      ctx.stroke();
    }
  } else if (code === '=') {
    ctx.fillStyle = checker ? '#a97e4f' : '#9d7447'; ctx.fillRect(px, py, s, s);
    ctx.fillStyle = 'rgba(70,45,20,0.35)';
    for (let i = 0; i < 8; i++) ctx.fillRect(px + hash(x, y, i) * s, py + hash(x, y, i + 20) * s, 5, 3);
    ctx.fillStyle = 'rgba(255,220,160,0.25)';
    ctx.fillRect(px, py, s, 4);
  } else if (code === 'G') {
    ctx.fillStyle = checker ? '#8a6a44' : '#7f613e'; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = 'rgba(60,40,18,0.5)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * s / 4); ctx.lineTo(px + s, py + i * s / 4); ctx.stroke(); }
  } else {
    const g = ctx.createLinearGradient(px, py, px, py + s);
    g.addColorStop(0, checker ? '#3d6b3f' : '#37633a');
    g.addColorStop(1, checker ? '#2c5230' : '#274a2b');
    ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = 'rgba(150,210,130,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const gx = px + 6 + hash(x, y, i) * (s - 12), gy = py + 10 + hash(x, y, i + 30) * (s - 14);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
    }
    if (hash(x, y, 99) > 0.72) { // fireflies
      const fx = px + s / 2 + Math.sin(t / 600 + x * 3 + y) * 18;
      const fy = py + s / 2 + Math.cos(t / 800 + y * 4) * 14;
      ctx.fillStyle = `rgba(255,240,150,${0.35 + 0.35 * Math.sin(t / 300 + x + y * 7)})`;
      ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(16,20,30,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);

  if (code === '#') drawStone(ctx, px, py, s, x, y);
  if (code === 'T') drawBanyan(ctx, px, py, s, x, y, t);
}

function drawStone(ctx, px, py, s, x, y) {
  const cx = px + s / 2, cy = py + s / 2 + 8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  const rock = (ox, oy, r, shade) => {
    ctx.fillStyle = shade;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rad = r * (0.75 + hash(x + i, y) * 0.4);
      const vx = cx + ox + Math.cos(a) * rad, vy = cy + oy + Math.sin(a) * rad * 0.8;
      i === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.fill();
  };
  rock(-12, 6, 22, '#5c6068'); rock(14, 10, 17, '#4c5058'); rock(0, -10, 24, '#6d727c');
  ctx.fillStyle = 'rgba(255,200,150,0.35)';
  ctx.beginPath(); ctx.ellipse(cx - 6, cy - 22, 12, 5, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(90,160,90,0.7)'; // moss
  ctx.beginPath(); ctx.ellipse(cx + 12, cy - 4, 9, 4, 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawBanyan(ctx, px, py, s, x, y, t) {
  const cx = px + s / 2, cy = py + s / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy + 26); ctx.quadraticCurveTo(cx - 4, cy, cx - 2, cy - 22); ctx.stroke();
  ctx.lineWidth = 3;
  for (const dx of [-20, -8, 10, 22]) { // hanging roots
    ctx.beginPath(); ctx.moveTo(cx + dx, cy - 26);
    ctx.quadraticCurveTo(cx + dx + Math.sin(t / 900 + dx) * 2, cy, cx + dx, cy + 24); ctx.stroke();
  }
  const canopy = [['#24512e', 0, -34, 34], ['#2c6238', -24, -24, 24], ['#2c6238', 24, -24, 24],
    ['#37784a', -10, -42, 22], ['#37784a', 14, -40, 20], ['#458c57', 0, -48, 16]];
  for (const [color, dx, dy, r] of canopy) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,190,120,0.28)';
  ctx.beginPath(); ctx.arc(cx - 14, cy - 46, 13, 0, Math.PI * 2); ctx.fill();
}

// The split gate (candi bentar) spanning the two G tiles on the west edge.
function drawGate(ctx, t) {
  const x = BOARD.x - 6;
  const top = BOARD.y + 3 * BOARD.tile, bottom = BOARD.y + 5 * BOARD.tile;
  const tower = (y0, flip) => {
    const h = BOARD.tile;
    for (let i = 0; i < 5; i++) {
      const w = 34 - i * 5;
      const yy = flip ? y0 + h - (i + 1) * (h / 5) : y0 + i * (h / 5);
      ctx.fillStyle = i % 2 ? '#7a4a34' : '#8a563c';
      ctx.fillRect(x + (34 - w) / 2, yy, w, h / 5 - 1);
    }
  };
  tower(top, false); tower(bottom - BOARD.tile, true);
  // Lanterns in the gap, breathing light.
  for (const ly of [top + BOARD.tile + 14, bottom - BOARD.tile - 14]) {
    const glow = ctx.createRadialGradient(x + 17, ly, 2, x + 17, ly, 44);
    glow.addColorStop(0, `rgba(255,190,90,${0.75 + 0.15 * Math.sin(t / 280 + ly)})`);
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, ly - 46, 94, 92);
    ctx.fillStyle = '#ffca7a';
    rr(ctx, x + 10, ly - 9, 14, 18, 5); ctx.fill();
    ctx.fillStyle = '#8a3b2a';
    ctx.fillRect(x + 8, ly - 12, 18, 4); ctx.fillRect(x + 8, ly + 9, 18, 4);
  }
}

// ---- unit figures -----------------------------------------------------------

function figureBase(ctx, cx, cy, scale, unit, t, opts) {
  const bob = Math.sin(t / 420 + (unit.x * 3 + unit.y * 7)) * 2.2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 26 * scale, 24 * scale, 8 * scale, 0, 0, Math.PI * 2); ctx.fill();
  // Team ring
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(246,196,83,0.95)' : 'rgba(190,90,220,0.9)';
  ctx.lineWidth = opts.active ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 26 * scale, 26 * scale, 10 * scale, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.active) {
    ctx.strokeStyle = `rgba(255,240,190,${0.5 + 0.4 * Math.sin(t / 180)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 26 * scale, 32 * scale, 13 * scale, 0, 0, Math.PI * 2); ctx.stroke();
  }
  return bob;
}

function robe(ctx, cx, cy, scale, color, trim, width = 20) {
  const g = ctx.createLinearGradient(cx, cy - 10 * scale, cx, cy + 28 * scale);
  g.addColorStop(0, color); g.addColorStop(1, shade(color, -42));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - width * scale, cy + 27 * scale);
  ctx.quadraticCurveTo(cx - width * 0.72 * scale, cy - 6 * scale, cx - 9 * scale, cy - 12 * scale);
  ctx.lineTo(cx + 9 * scale, cy - 12 * scale);
  ctx.quadraticCurveTo(cx + width * 0.72 * scale, cy - 6 * scale, cx + width * scale, cy + 27 * scale);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = trim; ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - width * scale, cy + 27 * scale);
  ctx.quadraticCurveTo(cx, cy + 20 * scale, cx + width * scale, cy + 27 * scale);
  ctx.stroke();
  // Sash
  ctx.strokeStyle = trim; ctx.lineWidth = 4.5 * scale;
  ctx.beginPath(); ctx.moveTo(cx - 11 * scale, cy + 2 * scale); ctx.lineTo(cx + 12 * scale, cy + 12 * scale); ctx.stroke();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function head(ctx, cx, cy, scale, skin = '#c98a5e') {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy, 10.5 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1c14';
  ctx.beginPath(); ctx.arc(cx - 3.6 * scale, cy - 0.5 * scale, 1.5 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.6 * scale, cy - 0.5 * scale, 1.5 * scale, 0, Math.PI * 2); ctx.fill();
}

function drawHero(ctx, unit, cx, cy, t, opts) {
  const scale = 1;
  const bob = figureBase(ctx, cx, cy, scale, unit, t, opts);
  const y = cy + bob;
  if (unit.kind === 'barongan') {
    robe(ctx, cx, y, scale, unit.color, unit.trim, 23);
    // Lion mask: mane of flame petals, white face, fangs, bulging eyes.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 ? '#e8762d' : '#f6c453';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 19, y - 24 + Math.sin(a) * 19, 7, 11, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f3ead8';
    ctx.beginPath(); ctx.arc(cx, y - 24, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.ellipse(cx, y - 14, 10, 6, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const dx of [-6, 6]) {
      ctx.beginPath(); ctx.moveTo(cx + dx - 2.5, y - 15); ctx.lineTo(cx + dx + 2.5, y - 15); ctx.lineTo(cx + dx, y - 7); ctx.fill();
    }
    for (const dx of [-7, 7]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + dx, y - 29, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1410'; ctx.beginPath(); ctx.arc(cx + dx, y - 29, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.ellipse(cx, y - 21, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'penari') {
    robe(ctx, cx, y, scale, unit.color, unit.trim, 17);
    head(ctx, cx, y - 22, scale);
    // Hair bun with gold flowers
    ctx.fillStyle = '#241612';
    ctx.beginPath(); ctx.arc(cx, y - 31, 8, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 8, y - 34, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6c453';
    for (const [dx, dy] of [[-7, -33], [0, -37], [9, -38]]) {
      ctx.beginPath(); ctx.arc(cx + dx, y + dy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // Two fans, open
    for (const side of [-1, 1]) {
      const fx = cx + side * 24, fy = y - 6 + Math.sin(t / 300 + side) * 2;
      ctx.fillStyle = '#ffd9ec';
      ctx.beginPath(); ctx.moveTo(cx + side * 8, y + 2);
      ctx.arc(fx, fy, 15, side > 0 ? -2.4 : Math.PI - 0.7, side > 0 ? -0.7 : Math.PI + 2.4, side < 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e5639e'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = (side > 0 ? -2.3 : Math.PI + 0.8) + i * 0.5 * side;
        ctx.beginPath(); ctx.moveTo(cx + side * 8, y + 2);
        ctx.lineTo(fx + Math.cos(a) * 15, fy + Math.sin(a) * 15); ctx.stroke();
      }
    }
  } else if (unit.kind === 'dalang') {
    robe(ctx, cx, y, scale, unit.color, unit.trim, 18);
    head(ctx, cx, y - 22, scale, '#b57a4e');
    // Blangkon headcloth + white beard
    ctx.fillStyle = '#3c2a5e';
    ctx.beginPath(); ctx.arc(cx, y - 27, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(cx - 11, y - 28, 22, 5);
    ctx.fillStyle = '#f6c453'; ctx.beginPath(); ctx.arc(cx, y - 33, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,238,230,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 16); ctx.quadraticCurveTo(cx, y + 2, cx + 7, y - 16);
    ctx.quadraticCurveTo(cx, y - 11, cx - 7, y - 16); ctx.fill();
    // Shadow puppet on a stick, held high
    const px = cx + 26, py = y - 34 + Math.sin(t / 500) * 2;
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx + 10, y + 4); ctx.lineTo(px, py + 16); ctx.stroke();
    ctx.fillStyle = 'rgba(30,20,50,0.92)';
    ctx.beginPath(); ctx.ellipse(px, py, 7, 15, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 4, py - 17, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(246,196,83,0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(px, py, 7, 15, 0.25, 0, Math.PI * 2); ctx.stroke();
  } else if (unit.kind === 'penabuh') {
    robe(ctx, cx, y, scale, unit.color, unit.trim, 19);
    head(ctx, cx, y - 22, scale);
    ctx.fillStyle = '#173f3a';
    ctx.beginPath(); ctx.arc(cx, y - 27, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 12, y - 28, 24, 4);
    // The gong he carries, bronze with a boss
    const gx = cx + 25, gy = y + 2;
    const g = ctx.createRadialGradient(gx - 4, gy - 4, 2, gx, gy, 17);
    g.addColorStop(0, '#f2d492'); g.addColorStop(0.6, '#c9973f'); g.addColorStop(1, '#8a6420');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(gx, gy, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6e4f16'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx, gy, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, 10.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a87c2a';
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
    // Mallet
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 12, y + 6); ctx.lineTo(cx - 24, y - 12); ctx.stroke();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.arc(cx - 25, y - 14, 5.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSpirit(ctx, unit, cx, cy, t, opts) {
  const scale = unit.boss ? 1.32 : 1;
  const bob = figureBase(ctx, cx, cy, scale, unit, t, opts);
  const y = cy + bob - 2;
  const eyes = (ex, ey, gap, r = 2.2, color = '#ffd23e') => {
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(ex - gap, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + gap, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  };
  if (unit.kind === 'buto') {
    robe(ctx, cx, y, scale, unit.color, '#2c4d28', 24);
    ctx.fillStyle = '#4c8a44';
    ctx.beginPath(); ctx.arc(cx, y - 26 * scale, 15 * scale, 0, Math.PI * 2); ctx.fill();
    // Horns, fangs, wild hair
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 4 * scale; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 11 * scale, y - 36 * scale);
      ctx.quadraticCurveTo(cx + side * 20 * scale, y - 46 * scale, cx + side * 15 * scale, y - 54 * scale);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e3319';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 14 * scale, y - 26 * scale + Math.sin(a) * 13 * scale, 5 * scale, 9 * scale, a, 0, Math.PI * 2);
      ctx.fill();
    }
    eyes(cx, y - 28 * scale, 6 * scale, 2.8 * scale, '#ff5a3e');
    ctx.fillStyle = '#fff';
    for (const dx of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * scale - 3, y - 16 * scale);
      ctx.lineTo(cx + dx * scale + 3, y - 16 * scale);
      ctx.lineTo(cx + dx * scale, y - 7 * scale);
      ctx.fill();
    }
    ctx.strokeStyle = '#2c4d28'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, y - 18 * scale, 9 * scale, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (unit.kind === 'genderuwo') {
    // A mass of dark hair with arms
    ctx.fillStyle = '#3a2c1e';
    ctx.beginPath(); ctx.ellipse(cx, y - 6, 24, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2c2014'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const hx = cx - 20 + hash(i, unit.y) * 40;
      const hy = y - 38 + hash(i, unit.x) * 62;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + 3, hy + 8, hx - 2, hy + 15); ctx.stroke();
    }
    ctx.fillStyle = '#241a10';
    ctx.beginPath(); ctx.ellipse(cx, y - 26, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    eyes(cx, y - 28, 4.5, 2.4, '#ff8a3e');
    ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 18, y - 14);
      ctx.quadraticCurveTo(cx + side * 32, y + 4, cx + side * 28, y + 22);
      ctx.stroke();
    }
  } else if (unit.kind === 'kunti') {
    // White dress, hair over the face
    const g = ctx.createLinearGradient(cx, y - 30, cx, y + 28);
    g.addColorStop(0, 'rgba(240,238,232,0.96)'); g.addColorStop(1, 'rgba(180,190,205,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 19, y + 28);
    ctx.quadraticCurveTo(cx - 13, y - 14, cx - 8, y - 20);
    ctx.lineTo(cx + 8, y - 20);
    ctx.quadraticCurveTo(cx + 13, y - 14, cx + 19, y + 28);
    ctx.quadraticCurveTo(cx, y + 21, cx - 19, y + 28);
    ctx.fill();
    ctx.fillStyle = '#14100e';
    ctx.beginPath(); ctx.ellipse(cx, y - 18, 12, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,14,0.85)'; ctx.lineWidth = 2.4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 3.4, y - 34);
      ctx.quadraticCurveTo(cx + i * 4.4 + Math.sin(t / 500 + i) * 2, y - 8, cx + i * 4.8, y + 8);
      ctx.stroke();
    }
    eyes(cx, y - 24, 4, 2, '#bfe3ff');
  } else if (unit.kind === 'leak') {
    // Flying head with trailing entrails, hovering
    const hy = y - 26 + Math.sin(t / 320) * 4;
    ctx.strokeStyle = 'rgba(194,59,78,0.85)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 5, hy + 13);
      ctx.quadraticCurveTo(cx + i * 8 + Math.sin(t / 260 + i * 2) * 5, hy + 30, cx + i * 6, hy + 46);
      ctx.stroke();
    }
    ctx.fillStyle = '#d9a07a';
    ctx.beginPath(); ctx.arc(cx, hy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1210';
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.9 + i * 0.15);
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 15, hy + Math.sin(a) * 14, 4.5, 10, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    eyes(cx, hy - 3, 5.5, 2.6, '#ff3e5a');
    ctx.fillStyle = '#7a1420';
    ctx.beginPath(); ctx.ellipse(cx, hy + 7, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const dx of [-4, 0, 4]) {
      ctx.beginPath(); ctx.moveTo(cx + dx - 1.8, hy + 4); ctx.lineTo(cx + dx + 1.8, hy + 4); ctx.lineTo(cx + dx, hy + 10); ctx.fill();
    }
    // Long tongue
    ctx.strokeStyle = '#c23b4e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, hy + 10);
    ctx.quadraticCurveTo(cx + 3, hy + 20, cx - 2 + Math.sin(t / 200) * 3, hy + 27); ctx.stroke();
  } else if (unit.kind === 'pocong') {
    // Tied shroud, hopping
    const hop = Math.abs(Math.sin(t / 380 + unit.x)) * 7;
    const py = y - hop;
    const g = ctx.createLinearGradient(cx, py - 34, cx, py + 28);
    g.addColorStop(0, '#e6e0d0'); g.addColorStop(1, '#b8b09c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 15, py + 28);
    ctx.quadraticCurveTo(cx - 17, py - 20, cx - 9, py - 30);
    ctx.quadraticCurveTo(cx, py - 38, cx + 9, py - 30);
    ctx.quadraticCurveTo(cx + 17, py - 20, cx + 15, py + 28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a8272'; ctx.lineWidth = 2.6;
    for (const dy of [-12, 2, 16]) {
      ctx.beginPath(); ctx.moveTo(cx - 14, py + dy); ctx.quadraticCurveTo(cx, py + dy + 4, cx + 14, py + dy); ctx.stroke();
    }
    // Knot on top, dark face
    ctx.fillStyle = '#d8d2c4';
    ctx.beginPath(); ctx.ellipse(cx, py - 38, 6, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241e18';
    ctx.beginPath(); ctx.ellipse(cx, py - 22, 8.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    eyes(cx, py - 24, 3.6, 2, '#ffd23e');
  } else if (unit.kind === 'tuyul') {
    // Small bald child spirit
    ctx.fillStyle = '#a8c686';
    ctx.beginPath(); ctx.ellipse(cx, y + 8, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, y - 18, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a9a58';
    ctx.beginPath(); ctx.ellipse(cx - 13, y - 16, 4.5, 7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 13, y - 16, 4.5, 7, 0.5, 0, Math.PI * 2); ctx.fill();
    eyes(cx, y - 20, 5, 2.8, '#2a1c10');
    ctx.strokeStyle = '#4c6636'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(cx, y - 12, 6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    // Stolen coin pouch
    ctx.fillStyle = '#c9973f';
    ctx.beginPath(); ctx.ellipse(cx + 15, y + 14, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6c453';
    ctx.beginPath(); ctx.arc(cx + 12, y + 4, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawUnit(ctx, unit, pos, t, opts) {
  const flash = opts.flash && opts.flash.unit === unit ? opts.flash.k : 0;
  ctx.save();
  if (flash > 0) ctx.globalAlpha = 1 - flash * 0.45;
  if (unit.side === 'hero') drawHero(ctx, unit, pos.x, pos.y, t, opts);
  else drawSpirit(ctx, unit, pos.x, pos.y, t, opts);
  ctx.restore();
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${flash * 0.4})`;
    ctx.beginPath(); ctx.arc(pos.x, pos.y - 8, 30, 0, Math.PI * 2); ctx.fill();
  }
  // HP bar + name
  const w = unit.boss ? 62 : 52;
  const bx = pos.x - w / 2, by = pos.y + 38;
  ctx.fillStyle = 'rgba(10,12,20,0.72)';
  rr(ctx, bx - 2, by - 2, w + 4, 10, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#f6c453' : '#e2483d';
  if (frac > 0) { rr(ctx, bx, by, w * frac, 6, 3); ctx.fill(); }
  text(ctx, unit.name.split(' ')[0], pos.x, by + 20, {
    size: 12.5, bold: true, align: 'center',
    color: unit.side === 'hero' ? '#ffe9b8' : '#e6ccff',
  });
  // Tempo flame: this guardian rides the current beat
  if (opts.tempo) {
    const fy = pos.y - 58 + Math.sin(t / 240 + unit.x) * 2.5;
    ctx.fillStyle = '#f6c453';
    ctx.shadowColor = '#f6a83e'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(pos.x, fy - 9);
    ctx.quadraticCurveTo(pos.x + 6, fy, pos.x + 3.5, fy + 6);
    ctx.quadraticCurveTo(pos.x, fy + 9, pos.x - 3.5, fy + 6);
    ctx.quadraticCurveTo(pos.x - 6, fy, pos.x, fy - 9);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ---- chrome: top bar, panel -------------------------------------------------

function portrait(ctx, unit, x, y, r, t, active, done) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, unit.side === 'hero' ? '#4a3a5e' : '#2c1e3e');
  g.addColorStop(1, '#1a1426');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.translate(x, y + r * 0.55);
  ctx.scale(r / 34, r / 34);
  ctx.translate(-x, -(y + r * 0.55));
  if (unit.side === 'hero') drawHero(ctx, unit, x, y + r * 0.55, t, {});
  else drawSpirit(ctx, unit, x, y + r * 0.55, t, {});
  ctx.restore();
  ctx.strokeStyle = active ? '#f6c453' : unit.side === 'hero' ? 'rgba(246,196,83,0.55)' : 'rgba(190,90,220,0.55)';
  ctx.lineWidth = active ? 3.4 : 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  if (done) {
    ctx.fillStyle = 'rgba(12,10,20,0.62)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // mini hp
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,12,20,0.8)';
  rr(ctx, x - r, y + r - 3, r * 2, 6, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#f6c453' : '#e2483d';
  if (frac > 0) { rr(ctx, x - r, y + r - 3, r * 2 * frac, 6, 3); ctx.fill(); }
}

function drawTopBar(ctx, state, t) {
  text(ctx, TITLE, 30, 46, { size: 34, bold: true, color: '#f6c453' });
  text(ctx, SUBTITLE, 32, 70, { size: 15, color: '#d8c9a8' });
  text(ctx, `Round ${state.round}`, 330, 46, { size: 20, bold: true, color: '#f3ead8' });
  const beat = currentBeat(state);
  text(ctx, `Beat: ${beat.name}`, 330, 70, { size: 15, color: beat.gong ? '#ffd23e' : '#cbb8e8' });
  // Turn order
  text(ctx, 'TURN ORDER', 500, 30, { size: 12, bold: true, color: '#a8977a' });
  const cur = currentUnit(state);
  state.order.forEach((u, i) => {
    if (!u.alive) return;
    const x = 528 + i * 58, y = 58;
    portrait(ctx, u, x, y, 24, t, u === cur, i < state.turnIndex);
    if (u === cur) {
      ctx.fillStyle = '#f6c453';
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 38 + Math.sin(t / 200) * 2.5);
      ctx.lineTo(x + 7, y - 38 + Math.sin(t / 200) * 2.5);
      ctx.lineTo(x, y - 29 + Math.sin(t / 200) * 2.5);
      ctx.fill();
    }
  });
  text(ctx, `Spirits left: ${living(state, 'spirit').length}`, W - 30, 46,
    { size: 18, bold: true, align: 'right', color: '#e6ccff' });
  text(ctx, 'M sound · H help · R restart', 30, 752,
    { size: 13.5, color: '#a8977a' });
}

export const BUTTONS = [
  { id: 'move', label: 'Move', key: '1' },
  { id: 'attack', label: 'Attack', key: '2' },
  { id: 'special', label: 'Special', key: '3' },
  { id: 'wait', label: 'Wait / End turn', key: 'Space' },
];
export function buttonRect(i) {
  return { x: PANEL.x + 16, y: PANEL.y + 330 + i * 52, w: PANEL.w - 32, h: 44 };
}

function drawPanel(ctx, state, ui, t) {
  ctx.fillStyle = 'rgba(24,18,38,0.88)';
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,83,0.4)'; ctx.lineWidth = 1.6;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16); ctx.stroke();

  // Tempo wheel
  const beat = currentBeat(state);
  text(ctx, 'GAMELAN TEMPO', PANEL.x + 18, PANEL.y + 34, { size: 13, bold: true, color: '#a8977a' });
  const names = ['Kenong', 'Kempul', 'GONG'];
  names.forEach((name, i) => {
    const x = PANEL.x + 52 + i * 92, y = PANEL.y + 78;
    const on = (state.beat % 3) === i;
    const g = ctx.createRadialGradient(x - 5, y - 6, 3, x, y, 30);
    g.addColorStop(0, on ? '#f2d492' : '#6e5a34');
    g.addColorStop(1, on ? '#a87c2a' : '#453a22');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, on ? 29 : 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = on ? '#ffd23e' : 'rgba(246,196,83,0.3)';
    ctx.lineWidth = on ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(x, y, on ? 29 : 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = on ? '#8a6420' : '#57492a';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, name, x, y + 48, { size: 14, bold: on, align: 'center', color: on ? '#ffd23e' : '#8f7f63' });
  });
  text(ctx, beat.note, PANEL.x + PANEL.w / 2, PANEL.y + 152,
    { size: 15.5, align: 'center', color: '#f3ead8' });

  // Selected / current unit card
  const unit = ui.inspect || currentUnit(state);
  if (unit) {
    const cy = PANEL.y + 176;
    ctx.fillStyle = 'rgba(255,240,210,0.06)';
    rr(ctx, PANEL.x + 14, cy, PANEL.w - 28, 138, 12); ctx.fill();
    portrait(ctx, unit, PANEL.x + 58, cy + 52, 36, t, unit === currentUnit(state), false);
    text(ctx, unit.name, PANEL.x + 108, cy + 34, { size: 20, bold: true, color: '#ffe9b8' });
    text(ctx, unit.title, PANEL.x + 108, cy + 56, { size: 14, color: '#cbb8e8' });
    const bonus = beatBonus(state, unit);
    const lines = [
      `HP ${unit.hp}/${unit.maxHp}   ATK ${unit.atk}${bonus.dmg ? `+${bonus.dmg}` : ''}   DEF ${unit.def}`,
      `Move ${unit.move}${bonus.move ? `+${bonus.move}` : ''}   Range ${unit.range}   Speed ${unit.speed}`,
      unit.side === 'hero'
        ? (unit.cd > 0 ? `${unit.special.name} — ready in ${unit.cd}` : `${unit.special.name} — READY`)
        : (unit.boss ? 'Boss — fell him to break the night' : 'Spirit of the sawah'),
    ];
    text(ctx, lines[0], PANEL.x + 108, cy + 80, { size: 15, color: '#f3ead8' });
    text(ctx, lines[1], PANEL.x + 108, cy + 100, { size: 15, color: '#f3ead8' });
    text(ctx, lines[2], PANEL.x + 24, cy + 128, { size: 14.5, bold: unit.side === 'hero' && unit.cd === 0, color: unit.side === 'hero' && unit.cd === 0 ? '#ffd23e' : '#b8a888' });
    const terr = terrainAt(unit.x, unit.y);
    text(ctx, `Standing: ${terr.name}`, PANEL.x + PANEL.w - 24, cy + 34,
      { size: 13, align: 'right', color: '#a8977a' });
  }

  // Action buttons (only meaningful on a guardian's turn)
  const cur = currentUnit(state);
  const heroTurn = state.phase === 'play' && cur && cur.side === 'hero' && !ui.animating;
  BUTTONS.forEach((btn, i) => {
    const r = buttonRect(i);
    let enabled = heroTurn;
    let label = btn.label;
    if (btn.id === 'move' && cur && cur.moved) enabled = false;
    if (btn.id === 'attack' && cur && cur.acted) enabled = false;
    if (btn.id === 'special' && cur) {
      label = cur.special ? cur.special.name : 'Special';
      if (cur.acted || cur.cd > 0) enabled = false;
    }
    const active = ui.mode === btn.id;
    ctx.fillStyle = active ? '#8a5a1e' : enabled ? 'rgba(246,196,83,0.14)' : 'rgba(255,255,255,0.04)';
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = active ? '#ffd23e' : enabled ? 'rgba(246,196,83,0.65)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = active ? 2.6 : 1.6;
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
    text(ctx, label, r.x + 16, r.y + 28, {
      size: 17, bold: true, color: enabled ? '#ffe9b8' : '#6f6350',
    });
    text(ctx, btn.key, r.x + r.w - 14, r.y + 28, {
      size: 13.5, align: 'right', color: enabled ? '#cbb8e8' : '#57503f',
    });
  });

  // Battle log
  const logY = PANEL.y + 540;
  text(ctx, 'BATTLE LOG', PANEL.x + 18, logY, { size: 12.5, bold: true, color: '#a8977a' });
  state.log.slice(-3).forEach((line, i) => {
    text(ctx, line.length > 42 ? line.slice(0, 41) + '…' : line,
      PANEL.x + 18, logY + 22 + i * 20, { size: 13.5, color: i === 2 ? '#f3ead8' : '#b8a888' });
  });
}

function drawHighlights(ctx, state, ui, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t / 220);
  if (ui.moveTiles) {
    for (const tile of ui.moveTiles.values()) {
      const px = BOARD.x + tile.x * BOARD.tile, py = BOARD.y + tile.y * BOARD.tile;
      ctx.fillStyle = `rgba(110,220,140,${0.16 + pulse * 0.1})`;
      ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.strokeStyle = 'rgba(140,255,170,0.55)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
    }
  }
  if (ui.targets) {
    for (const target of ui.targets) {
      const c = tileCenter(target.x, target.y);
      ctx.strokeStyle = `rgba(255,90,70,${0.65 + pulse * 0.35})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y - 6, 34 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff5a46';
      ctx.beginPath();
      ctx.moveTo(c.x - 8, c.y - 62 - pulse * 4); ctx.lineTo(c.x + 8, c.y - 62 - pulse * 4);
      ctx.lineTo(c.x, c.y - 50 - pulse * 4); ctx.fill();
    }
  }
  if (ui.cursor) {
    const px = BOARD.x + ui.cursor.x * BOARD.tile, py = BOARD.y + ui.cursor.y * BOARD.tile;
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2.6;
    const L = 16;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + BOARD.tile, py, -1, 1],
      [px, py + BOARD.tile, 1, -1], [px + BOARD.tile, py + BOARD.tile, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
      ctx.stroke();
    }
  }
  if (ui.hoverTile && ui.moveTiles && ui.moveTiles.has(`${ui.hoverTile.x},${ui.hoverTile.y}`)) {
    const tile = ui.moveTiles.get(`${ui.hoverTile.x},${ui.hoverTile.y}`);
    ctx.strokeStyle = 'rgba(255,240,190,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
    ctx.beginPath();
    tile.path.forEach((p, i) => {
      const c = tileCenter(p.x, p.y);
      i === 0 ? ctx.moveTo(c.x, c.y + 18) : ctx.lineTo(c.x, c.y + 18);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    const k = f.age / f.life;
    ctx.globalAlpha = 1 - k * k;
    text(ctx, f.text, f.x, f.y - k * 46, {
      size: f.big ? 30 : 23, bold: true, align: 'center', color: f.color,
    });
    ctx.globalAlpha = 1;
  }
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function overlay(ctx, title, lines, accent = '#f6c453') {
  ctx.fillStyle = 'rgba(14,10,26,0.72)';
  ctx.fillRect(0, 0, W, H);
  const bw = 720, bh = 120 + lines.length * 34;
  const bx = (W - bw) / 2, by = (H - bh) / 2;
  ctx.fillStyle = 'rgba(30,22,48,0.96)';
  rr(ctx, bx, by, bw, bh, 20); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
  rr(ctx, bx, by, bw, bh, 20); ctx.stroke();
  text(ctx, title, W / 2, by + 66, { size: 44, bold: true, align: 'center', color: accent });
  lines.forEach((line, i) =>
    text(ctx, line, W / 2, by + 112 + i * 34, { size: 19, align: 'center', color: '#f3ead8' }));
}

export function draw(ctx, state, ui, t) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, t);
  // Board frame
  ctx.fillStyle = 'rgba(18,14,30,0.9)';
  rr(ctx, BOARD.x - 10, BOARD.y - 10, BOARD.w + 20, BOARD.h + 20, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,83,0.45)'; ctx.lineWidth = 2;
  rr(ctx, BOARD.x - 10, BOARD.y - 10, BOARD.w + 20, BOARD.h + 20, 18); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, t);
  drawGate(ctx, t);
  drawHighlights(ctx, state, ui, t);
  // Units sorted by row so southern figures overlap northern ones.
  const sorted = living(state).slice().sort((a, b) => a.y - b.y);
  const cur = currentUnit(state);
  for (const unit of sorted) {
    const pos = ui.positions.get(unit.id) || tileCenter(unit.x, unit.y);
    drawUnit(ctx, unit, { x: pos.x, y: pos.y - 14 }, t, {
      active: unit === cur && state.phase === 'play',
      tempo: beatBonus(state, unit).dmg > 0,
      flash: ui.flash,
    });
  }
  drawFloaters(ctx, ui);
  drawTopBar(ctx, state, t);
  drawPanel(ctx, state, ui, t);
  if (ui.banner) {
    const k = ui.banner.age / ui.banner.life;
    ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI);
    text(ctx, ui.banner.text, BOARD.x + BOARD.w / 2, BOARD.y + 90,
      { size: 52, bold: true, align: 'center', color: '#ffd23e' });
    if (ui.banner.sub) text(ctx, ui.banner.sub, BOARD.x + BOARD.w / 2, BOARD.y + 128,
      { size: 21, align: 'center', color: '#ffe9b8' });
    ctx.globalAlpha = 1;
  }
  if (state.phase === 'title') {
    overlay(ctx, TITLE, [
      SUBTITLE,
      '',
      'Four guardians. Six spirits. One gate, at dusk.',
      'Move on the pematang, hide in banyan shade,',
      'and strike when your instrument sounds:',
      'Kenong, Kempul, then the great GONG.',
      '',
      'Click or press Enter to begin',
    ]);
  } else if (state.phase === 'won') {
    const stars = '★'.repeat(rating(state)) + '☆'.repeat(3 - rating(state));
    overlay(ctx, 'THE GATE HOLDS!', [
      stars,
      `The spirits scatter in ${state.round} rounds.`,
      `Damage dealt ${state.stats.dealt} · taken ${state.stats.taken}`,
      `Guardians standing: ${living(state, 'hero').length} of 4`,
      '',
      'Press R to guard another dusk',
    ], '#7ed957');
  } else if (state.phase === 'lost') {
    overlay(ctx, 'THE GATE FALLS', [
      'The last guardian kneels. The sawah goes quiet.',
      `You felled ${state.stats.felled} of 6 spirits in ${state.round} rounds.`,
      '',
      'Press R — the gong will sound again',
    ], '#e2483d');
  } else if (ui.help) {
    overlay(ctx, 'HOW TO GUARD', [
      'Your guardian acts when their portrait is lit.',
      'Move (1), then Attack (2) or Special (3), or Wait (Space).',
      'Green tiles are reachable; red rings are targets.',
      'Sawah slows and blunts melee. Pematang strikes +1.',
      'Banyan shade guards -2. Stone blocks arrows.',
      'Tempo: Kenong lifts Penari & Dalang, Kempul lifts',
      'Barongan & Penabuh, the GONG lifts everyone.',
      'Arrows/WASD + Enter play without the mouse. H closes.',
    ]);
  }
}
