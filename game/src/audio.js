// Gong Penjaga — synthesized gamelan. No audio files: every metallophone,
// gong, hit, and heal is built from oscillators and filtered noise at runtime.
// The context is created lazily on the first user interaction, as browsers require.

let ctx = null;
let master = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (master && ctx) master.gain.setValueAtTime(muted ? 0 : 0.5, ctx.currentTime);
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}

// Call from any click/keypress; safe to call repeatedly.
export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  const compressor = ctx.createDynamicsCompressor();
  master.connect(compressor);
  compressor.connect(ctx.destination);
}

// One struck metal bar: a fundamental plus inharmonic partials, fast attack,
// long shimmering decay — the recipe for kenong and kempul alike.
function metallophone(freq, { gain = 0.3, decay = 2.4, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const partials = [
    { ratio: 1, level: 1 },
    { ratio: 2.76, level: 0.45 },
    { ratio: 5.4, level: 0.18 },
    { ratio: 8.9, level: 0.07 },
  ];
  for (const { ratio, level } of partials) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain * level, t0 + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay / (1 + ratio * 0.35));
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t0 + decay + 0.1);
  }
}

// The great gong: deep fundamental, slow bloom, very long tail.
function gongStrike(freq = 82, gain = 0.55, decay = 5.5) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const partials = [
    { ratio: 1, level: 1 },
    { ratio: 1.48, level: 0.6 },
    { ratio: 2.09, level: 0.45 },
    { ratio: 2.94, level: 0.3 },
    { ratio: 4.2, level: 0.16 },
  ];
  for (const { ratio, level } of partials) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * ratio * 1.01, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * ratio, t0 + 0.4);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain * level, t0 + 0.03 + ratio * 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t0 + decay + 0.1);
  }
}

function noiseBurst({ gain = 0.2, decay = 0.15, filterFreq = 1800, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * decay));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
  source.connect(filter);
  filter.connect(env);
  env.connect(master);
  source.start(t0);
}

// Pelog-flavoured pitches for the three beats.
const BEAT_PITCH = { kenong: 587.33, kempul: 440, gong: 82.4 };

export function playBeat(beatId) {
  if (beatId === 'gong') {
    gongStrike(BEAT_PITCH.gong);
    metallophone(329.63, { gain: 0.16, decay: 3, delay: 0.05 });
  } else if (beatId === 'kenong') {
    metallophone(BEAT_PITCH.kenong, { gain: 0.3, decay: 2.6 });
    metallophone(BEAT_PITCH.kenong * 1.5, { gain: 0.12, decay: 1.8, delay: 0.09 });
  } else {
    metallophone(BEAT_PITCH.kempul, { gain: 0.28, decay: 2.2 });
    metallophone(BEAT_PITCH.kempul * 0.75, { gain: 0.1, decay: 1.6, delay: 0.09 });
  }
}

export function playHit(heavy = false) {
  noiseBurst({ gain: heavy ? 0.34 : 0.2, decay: heavy ? 0.28 : 0.16, filterFreq: heavy ? 700 : 1500 });
  metallophone(heavy ? 196 : 293.66, { gain: 0.12, decay: 0.7 });
}

export function playSpecial(specialId) {
  switch (specialId) {
    case 'roar':
      gongStrike(65.4, 0.5, 3.5);
      noiseBurst({ gain: 0.3, decay: 0.5, filterFreq: 400 });
      break;
    case 'cyclone':
      noiseBurst({ gain: 0.22, decay: 0.7, filterFreq: 2600 });
      metallophone(880, { gain: 0.14, decay: 1.2, delay: 0.08 });
      metallophone(1174.66, { gain: 0.1, decay: 1.2, delay: 0.18 });
      break;
    case 'puppet':
      metallophone(739.99, { gain: 0.2, decay: 1.6 });
      metallophone(1108.73, { gain: 0.14, decay: 1.4, delay: 0.12 });
      break;
    case 'healing-gong':
      gongStrike(164.81, 0.34, 4);
      metallophone(659.25, { gain: 0.12, decay: 2.4, delay: 0.1 });
      break;
    default:
      metallophone(523.25, { gain: 0.18, decay: 1.5 });
  }
}

export function playHeal() {
  metallophone(659.25, { gain: 0.12, decay: 1.8 });
  metallophone(987.77, { gain: 0.1, decay: 1.8, delay: 0.1 });
}

export function playDeath(spirit = true) {
  if (spirit) {
    metallophone(1174.66, { gain: 0.12, decay: 2.2 });
    metallophone(587.33, { gain: 0.1, decay: 2.6, delay: 0.14 });
  } else {
    gongStrike(73.42, 0.45, 4.5);
  }
}

export function playSelect() {
  metallophone(783.99, { gain: 0.07, decay: 0.5 });
}

export function playVictory() {
  metallophone(523.25, { gain: 0.22, decay: 2.4 });
  metallophone(659.25, { gain: 0.22, decay: 2.4, delay: 0.18 });
  metallophone(783.99, { gain: 0.22, decay: 2.8, delay: 0.36 });
  gongStrike(82.4, 0.5, 6);
}

export function playDefeat() {
  metallophone(392, { gain: 0.2, decay: 2.6 });
  metallophone(311.13, { gain: 0.2, decay: 3, delay: 0.3 });
  gongStrike(61.74, 0.45, 6);
}
