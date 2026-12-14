// Gong Penjaga — procedural canvas art. Every tile, guardian, and spirit is
// drawn from shapes at runtime; there are no image files to load.

import { BOARD_W, BOARD_H } from './config.js';
import { beatOf, tileKey, terrainCodeAt } from './world.js';

export const TILE = 68;
export const BOARD_PX_W = BOARD_W * TILE;
export const BOARD_PX_H = BOARD_H * TILE;

// Small deterministic hash so rice strokes and stones sit still between frames.
function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSawah(ctx, px, py, x, y) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, '#2e6f73');
  grad.addColorStop(1, '#245a63');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  // Flooded mirror sheen and young rice shoots.
  ctx.fillStyle = 'rgba(255,214,150,0.10)';
  ctx.fillRect(px + 4, py + 6 + hash2(x, y, 1) * 10, TILE - 8, 3);
  ctx.strokeStyle = 'rgba(140,220,150,0.75)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const sx = px + 7 + hash2(x, y, 10 + i) * (TILE - 14);
    const sy = py + TILE - 8 - hash2(x, y, 30 + i) * 16;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx - 3, sy - 9, sx - 5, sy - 14);
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 3, sy - 10, sx + 5, sy - 15);
    ctx.stroke();
  }
}

function drawPematang(ctx, px, py, x, y) {
  const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  grad.addColorStop(0, '#c9a35f');
  grad.addColorStop(1, '#a87f42');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(90,60,25,0.35)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(
      px + 8 + hash2(x, y, 50 + i) * (TILE - 16),
      py + 8 + hash2(x, y, 70 + i) * (TILE - 16),
      3.5, 2, hash2(x, y, i) * 3, 0, Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,230,170,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
}

function drawBeringin(ctx, px, py, x, y) {
  drawSawah(ctx, px, py, x, y);
  ctx.fillStyle = 'rgba(18,46,32,0.55)';
  ctx.fillRect(px, py, TILE, TILE);
  // Trunk, then a layered canopy spilling over the tile edges.
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(px + TILE / 2 - 4, py + TILE / 2, 8, TILE / 2 - 4);
  const greens = ['#1d4d33', '#256b45', '#2f8557'];
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = greens[layer];
    for (let i = 0; i < 5; i++) {
      const cx = px + TILE / 2 + (hash2(x, y, 90 + layer * 7 + i) - 0.5) * 34;
      const cy = py + 20 + layer * 9 + (hash2(x, y, 120 + layer * 7 + i) - 0.5) * 12;
      ctx.beginPath();
      ctx.arc(cx, cy, 17 - layer * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,80,50,0.8)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const hx = px + 12 + hash2(x, y, 150 + i) * (TILE - 24);
    ctx.beginPath();
    ctx.moveTo(hx, py + 26);
    ctx.quadraticCurveTo(hx + 3, py + 42, hx, py + 54);
    ctx.stroke();
  }
}

function drawStone(ctx, px, py, x, y) {
  drawSawah(ctx, px, py, x, y);
  const cx = px + TILE / 2;
  const cy = py + TILE / 2 + 4;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  grad.addColorStop(0, '#9aa3ad');
  grad.addColorStop(1, '#5d666f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  const points = 7;
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
    const radius = 24 + hash2(x, y, 200 + i) * 7;
    const vx = cx + Math.cos(angle) * radius;
    const vy = cy + Math.sin(angle) * radius * 0.88;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,46,54,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx - 9, cy - 12, 10, 5, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawGate(ctx, px, py) {
  drawPematang(ctx, px, py, 5, 7);
  // The split gate (candi bentar): two stepped towers with a road between.
  for (const side of [-1, 1]) {
    const baseX = px + TILE / 2 + side * 13 - (side < 0 ? 15 : 0);
    const tiers = [[15, 44], [12, 34], [9, 24], [6, 15]];
    tiers.forEach(([w, h], i) => {
      ctx.fillStyle = i % 2 ? '#8a4b38' : '#a35a41';
      const tx = side < 0 ? baseX + (15 - w) : baseX;
      ctx.fillRect(tx, py + TILE - 6 - h, w, h);
      ctx.strokeStyle = 'rgba(60,30,20,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, py + TILE - 6 - h, w, h);
    });
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + 12, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx) {
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const px = x * TILE;
      const py = y * TILE;
      const code = terrainCodeAt(x, y);
      if (code === '.') drawSawah(ctx, px, py, x, y);
      else if (code === '=') drawPematang(ctx, px, py, x, y);
      else if (code === 'T') drawBeringin(ctx, px, py, x, y);
      else if (code === '#') drawStone(ctx, px, py, x, y);
      else if (code === 'G') drawGate(ctx, px, py);
    }
  }
  ctx.strokeStyle = 'rgba(10,20,26,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= BOARD_W; x++) {
    ctx.beginPath(); ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, BOARD_PX_H); ctx.stroke();
  }
  for (let y = 0; y <= BOARD_H; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(BOARD_PX_W, y * TILE + 0.5); ctx.stroke();
  }
}

function drawHighlights(ctx, view) {
  const { state, mode, reach, targets, cursor, hover, pathPreview } = view;
  if (mode === 'move' && reach) {
    for (const tile of reach.values()) {
      ctx.fillStyle = 'rgba(84,170,255,0.34)';
      ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tile.x * TILE + 3, tile.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if ((mode === 'attack' || mode === 'special') && targets) {
    for (const target of targets) {
      ctx.fillStyle = mode === 'attack' ? 'rgba(255,70,60,0.36)' : 'rgba(190,110,255,0.38)';
      ctx.fillRect(target.x * TILE + 2, target.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = mode === 'attack' ? '#ff8a7a' : '#d9a8ff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(target.x * TILE + 3, target.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (pathPreview && pathPreview.length > 1) {
    ctx.fillStyle = 'rgba(255,240,190,0.95)';
    for (const step of pathPreview.slice(1)) {
      ctx.beginPath();
      ctx.arc(step.x * TILE + TILE / 2, step.y * TILE + TILE / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const focus = hover || cursor;
  if (focus && !state.over) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    roundRect(ctx, focus.x * TILE + 2, focus.y * TILE + 2, TILE - 4, TILE - 4, 8);
    ctx.stroke();
  }
}

// --- Unit portraits, drawn as little stage figures --------------------------

function eyes(ctx, cx, cy, gap, color = '#1c1410') {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx - gap, cy, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + gap, cy, 2.4, 0, Math.PI * 2); ctx.fill();
}

function drawBarongan(ctx, cx, cy, unit) {
  // Lion-mask mane: a ring of flame petals around a fierce face.
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#f2a03d' : unit.color;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(angle) * 19, cy - 6 + Math.sin(angle) * 19, 8, 5, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f7e3c3';
  ctx.beginPath(); ctx.arc(cx, cy - 6, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  for (const dx of [-6, -2, 2, 6]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx - 2, cy + 1);
    ctx.lineTo(cx + dx + 2, cy + 1);
    ctx.lineTo(cx + dx, cy + 7);
    ctx.closePath(); ctx.fill();
  }
  eyes(ctx, cx, cy - 11, 6, '#7a1610');
  ctx.fillStyle = '#7a2d20';
  roundRect(ctx, cx - 13, cy + 12, 26, 14, 5); ctx.fill();
}

function drawSari(ctx, cx, cy, unit) {
  // Two open fans either side of a dancer's silhouette.
  for (const side of [-1, 1]) {
    ctx.fillStyle = unit.accent;
    ctx.beginPath();
    ctx.moveTo(cx + side * 6, cy + 2);
    ctx.arc(cx + side * 6, cy + 2, 20, side < 0 ? Math.PI * 0.95 : -Math.PI * 0.35, side < 0 ? Math.PI * 1.55 : Math.PI * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = unit.color;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const angle = (side < 0 ? Math.PI : 0) + side * (-0.5 + i * 0.33);
      ctx.beginPath();
      ctx.moveTo(cx + side * 6, cy + 2);
      ctx.lineTo(cx + side * 6 + Math.cos(angle) * 20, cy + 2 + Math.sin(angle) * 20);
      ctx.stroke();
    }
  }
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 2);
  ctx.lineTo(cx - 10, cy + 26);
  ctx.lineTo(cx + 10, cy + 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(cx, cy - 12, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath(); ctx.arc(cx, cy - 16, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, cy - 22, 3.4, 0, Math.PI * 2); ctx.fill();
  eyes(ctx, cx, cy - 11, 3.4);
}

function drawDalang(ctx, cx, cy, unit) {
  // A shadow puppet held up on its rod, master behind the screen.
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(cx + 14, cy + 26); ctx.lineTo(cx + 10, cy - 8); ctx.stroke();
  ctx.fillStyle = '#2e2140';
  ctx.beginPath();
  ctx.ellipse(cx + 9, cy - 16, 7, 10, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy - 8); ctx.lineTo(cx + 16, cy - 6); ctx.lineTo(cx + 13, cy + 8); ctx.lineTo(cx + 5, cy + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = unit.accent;
  ctx.beginPath(); ctx.arc(cx + 11, cy - 19, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.color;
  roundRect(ctx, cx - 16, cy - 2, 22, 28, 7); ctx.fill();
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(cx - 5, cy - 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f1830';
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 16); ctx.lineTo(cx + 4, cy - 16); ctx.lineTo(cx - 2, cy - 27); ctx.lineTo(cx - 9, cy - 27);
  ctx.closePath(); ctx.fill();
  eyes(ctx, cx - 5, cy - 11, 3.6);
}

function drawWira(ctx, cx, cy, unit) {
  // The keeper beside his hanging gong.
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy - 24); ctx.lineTo(cx + 26, cy - 24);
  ctx.moveTo(cx + 26, cy - 24); ctx.lineTo(cx + 26, cy + 24);
  ctx.stroke();
  const grad = ctx.createRadialGradient(cx + 15, cy - 2, 2, cx + 15, cy - 2, 15);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.55, '#d9a441');
  grad.addColorStop(1, '#9c6f24');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx + 15, cy - 2, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7c5518';
  ctx.beginPath(); ctx.arc(cx + 15, cy - 2, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.color;
  roundRect(ctx, cx - 20, cy - 4, 20, 30, 7); ctx.fill();
  ctx.fillStyle = '#c98d5f';
  ctx.beginPath(); ctx.arc(cx - 10, cy - 14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#173f3c';
  ctx.beginPath(); ctx.arc(cx - 10, cy - 18, 9, Math.PI, Math.PI * 2); ctx.fill();
  eyes(ctx, cx - 10, cy - 13, 3.6);
}

function drawSpiritBody(ctx, cx, cy, unit, time) {
  const bob = Math.sin(time / 420 + unit.x * 1.7 + unit.y) * 2.4;
  const top = cy - 20 + bob;
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 24 + bob);
  ctx.quadraticCurveTo(cx - 17, top + 8, cx, top);
  ctx.quadraticCurveTo(cx + 17, top + 8, cx + 15, cy + 24 + bob);
  for (let i = 0; i < 4; i++) {
    const wx = cx + 15 - (i + 0.5) * 7.5;
    ctx.quadraticCurveTo(wx, cy + 17 + bob, wx - 3.75, cy + 24 + bob);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.94;
  ctx.fill();
  ctx.globalAlpha = 1;
  return bob;
}

function drawSpirit(ctx, cx, cy, unit, time) {
  const bob = drawSpiritBody(ctx, cx, cy, unit, time);
  const faceY = cy - 8 + bob;
  switch (unit.id) {
    case 'buto': {
      ctx.fillStyle = '#3f7a38';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 10, faceY - 12);
        ctx.lineTo(cx + side * 19, faceY - 24);
        ctx.lineTo(cx + side * 16, faceY - 6);
        ctx.closePath(); ctx.fill();
      }
      eyes(ctx, cx, faceY - 4, 6, '#ffe45e');
      ctx.fillStyle = '#fff';
      for (const dx of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx - 3, faceY + 6);
        ctx.lineTo(cx + dx + 3, faceY + 6);
        ctx.lineTo(cx + dx, faceY - 2);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'genderuwo': {
      ctx.strokeStyle = '#4a3220';
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const hx = cx - 13 + i * 3.2;
        ctx.beginPath();
        ctx.moveTo(hx, faceY - 12);
        ctx.quadraticCurveTo(hx + 2, faceY + 8, hx - 1, faceY + 24);
        ctx.stroke();
      }
      eyes(ctx, cx, faceY - 2, 5.5, '#ffb347');
      break;
    }
    case 'kuntilanak': {
      ctx.fillStyle = '#241f26';
      ctx.beginPath();
      ctx.ellipse(cx, faceY + 2, 13, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4efe4';
      ctx.beginPath();
      ctx.ellipse(cx, faceY - 2, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      eyes(ctx, cx, faceY - 4, 3.6, '#14100f');
      ctx.fillStyle = '#8c2f39';
      ctx.beginPath(); ctx.ellipse(cx, faceY + 4, 2.6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'leak': {
      ctx.fillStyle = '#e8b98d';
      ctx.beginPath(); ctx.arc(cx, faceY - 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a2436';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const hx = cx - 10 + i * 5;
        ctx.beginPath();
        ctx.moveTo(hx, faceY - 12);
        ctx.quadraticCurveTo(hx + 4, faceY - 22, hx + 8, faceY - 18);
        ctx.stroke();
      }
      eyes(ctx, cx, faceY - 5, 4.6, '#5c0f1c');
      ctx.fillStyle = '#fff';
      for (const dx of [-4, 4]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx - 2.4, faceY + 3);
        ctx.lineTo(cx + dx + 2.4, faceY + 3);
        ctx.lineTo(cx + dx, faceY + 10);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(160,40,60,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, faceY + 12); ctx.quadraticCurveTo(cx + 3, faceY + 22, cx, faceY + 30); ctx.stroke();
      break;
    }
    case 'pocong': {
      ctx.strokeStyle = 'rgba(92,102,86,0.8)';
      ctx.lineWidth = 2;
      for (const dy of [-16, 2, 16]) {
        ctx.beginPath();
        ctx.moveTo(cx - 13, cy + dy + bob);
        ctx.quadraticCurveTo(cx, cy + dy + 4 + bob, cx + 13, cy + dy + bob);
        ctx.stroke();
      }
      ctx.fillStyle = '#3d4438';
      ctx.beginPath();
      ctx.ellipse(cx, faceY - 2, 8.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      eyes(ctx, cx, faceY - 4, 3.8, '#e8f2d8');
      break;
    }
    case 'tuyul': {
      ctx.fillStyle = '#f2c49b';
      ctx.beginPath(); ctx.arc(cx, faceY - 4, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath(); ctx.arc(cx, faceY - 12, 5, Math.PI, Math.PI * 2); ctx.fill();
      eyes(ctx, cx, faceY - 5, 4.2);
      ctx.strokeStyle = '#7a4a20';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, faceY + 1, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      break;
    }
    default:
      eyes(ctx, cx, faceY, 5, '#fff');
  }
}

const GUARDIAN_DRAW = { barongan: drawBarongan, sari: drawSari, dalang: drawDalang, wira: drawWira };

function drawUnit(ctx, unit, view) {
  const offset = view.offsets?.get(unit.id) || { x: 0, y: 0 };
  const cx = unit.x * TILE + TILE / 2 + offset.x;
  const cy = unit.y * TILE + TILE / 2 + offset.y;
  const beat = beatOf(view.state);
  const empowered = unit.side === 'guardian'
    && (beat.id === 'gong' || unit.instrument === beat.id);
  const isActive = view.activeId === unit.id && !view.state.over;

  ctx.fillStyle = 'rgba(8,16,20,0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 27, 21, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isActive) {
    const pulse = 1 + Math.sin(view.time / 180) * 0.06;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 24, 27 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (empowered) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 29, view.time / 900, view.time / 900 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (unit.side === 'guardian') GUARDIAN_DRAW[unit.id](ctx, cx, cy, unit);
  else drawSpirit(ctx, cx, cy, unit, view.time);
}

// Name plate and HP bar, drawn in a second pass so neighbouring sprites
// never bury them; sized to stay readable when the shot is shrunk.
function drawUnitPlate(ctx, unit, view) {
  const offset = view.offsets?.get(unit.id) || { x: 0, y: 0 };
  const cx = unit.x * TILE + TILE / 2 + offset.x;
  const cy = unit.y * TILE + TILE / 2 + offset.y;
  const label = unit.name;
  ctx.font = '700 12px system-ui, sans-serif';
  const labelW = Math.max(44, ctx.measureText(label).width + 12);
  const lx = Math.min(Math.max(cx - labelW / 2, 2), BOARD_PX_W - labelW - 2);
  const plateY = cy + 30 > BOARD_PX_H - 16 ? cy - 48 : cy + 30;
  ctx.fillStyle = unit.side === 'guardian' ? 'rgba(66,38,14,0.9)' : 'rgba(38,24,52,0.9)';
  roundRect(ctx, lx, plateY, labelW, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + labelW / 2, plateY + 8);

  const barW = 46;
  const barY = Math.max(2, cy - 39);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,14,16,0.78)';
  roundRect(ctx, cx - barW / 2 - 1, barY, barW + 2, 9, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffc94d' : '#ff5a4d';
  if (frac > 0) {
    roundRect(ctx, cx - barW / 2, barY + 1, barW * frac, 7, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}`, cx, barY + 5);
}

function drawEffects(ctx, view) {
  for (const particle of view.particles || []) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const floater of view.floaters || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, floater.life * 1.6));
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,10,8,0.85)';
    ctx.strokeText(floater.text, floater.x, floater.y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

// One full frame. `view` carries the battle state plus UI-only dressing:
// mode highlights, cursor, animation offsets, particles, and floaters.
export function drawScene(ctx, view) {
  ctx.clearRect(0, 0, BOARD_PX_W, BOARD_PX_H);
  // Dusk wash over the whole field.
  const dusk = ctx.createLinearGradient(0, 0, 0, BOARD_PX_H);
  dusk.addColorStop(0, '#3b2d4d');
  dusk.addColorStop(0.45, '#274b52');
  dusk.addColorStop(1, '#1d3a3a');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, BOARD_PX_W, BOARD_PX_H);
  drawTerrain(ctx);
  drawHighlights(ctx, view);
  const units = view.state.units.filter((u) => u.alive)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  for (const unit of units) drawUnit(ctx, unit, view);
  for (const unit of units) drawUnitPlate(ctx, unit, view);
  drawEffects(ctx, view);
}

export { tileKey };
