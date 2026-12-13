// Gong Penjaga — synthesized gamelan-flavoured sound, no audio files.
// Pelog-ish scale, metallophone pings with a slow shimmer, and a real gong:
// a low fundamental with inharmonic partials that bloom and decay.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export const isMuted = () => muted;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const PELOG = [0, 1, 3, 7, 8, 10, 12]; // semitone steps, loosely pelog
const freq = (step, base = 392) => base * Math.pow(2, PELOG[step % PELOG.length] / 12 + Math.floor(step / PELOG.length));

function ping(step, { gain = 0.12, decay = 1.4, base = 392 } = {}) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime;
  const f = freq(step, base);
  for (const [mult, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = f * mult;
    env.gain.setValueAtTime(gain * g, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(ac.destination);
    osc.start(t); osc.stop(t + decay + 0.05);
  }
}

export function gong(big = false) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime;
  const base = big ? 65.4 : 98;
  const decay = big ? 4.5 : 2.6;
  for (const [mult, g] of [[1, 0.5], [1.5, 0.28], [2.02, 0.22], [2.74, 0.14], [3.76, 0.08]]) {
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = base * mult;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.16 * g + 0.02, t + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(ac.destination);
    osc.start(t); osc.stop(t + decay + 0.05);
  }
}

export const sfx = {
  select: () => ping(4, { gain: 0.06, decay: 0.5 }),
  move: () => ping(2, { gain: 0.05, decay: 0.4 }),
  hit: () => { ping(1, { gain: 0.14, decay: 0.7, base: 196 }); },
  fall: () => { ping(0, { gain: 0.16, decay: 1.8, base: 130.8 }); },
  heal: () => { ping(5, { gain: 0.09 }); setTimeout(() => ping(7, { gain: 0.09 }), 140); },
  special: () => { ping(3, { gain: 0.12 }); setTimeout(() => ping(6, { gain: 0.12 }), 110); },
  beat: (isGong) => (isGong ? gong(true) : ping(6, { gain: 0.1, decay: 2 })),
  win: () => { [0, 2, 4, 7].forEach((s, i) => setTimeout(() => ping(s, { gain: 0.13 }), i * 170)); setTimeout(() => gong(true), 720); },
  lose: () => { [4, 3, 1, 0].forEach((s, i) => setTimeout(() => ping(s, { gain: 0.12, base: 196 }), i * 220)); },
};
