// audio.js — synthesized WebAudio: paper rustle, fold snap, thunder, chimes.
// No audio files; everything is oscillators and filtered noise. Mutable.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = !!value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, Math.max(1, c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise({ seconds = 0.25, from = 3000, to = 800, gain = 0.12, type = 'bandpass' }) {
  if (muted) return;
  const c = ensureCtx(); if (!c) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds);
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(from, c.currentTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), c.currentTime + seconds);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
  src.connect(filter).connect(g).connect(c.destination);
  src.start();
}

function tone({ freq = 440, end = null, seconds = 0.2, gain = 0.08, type = 'sine', delay = 0 }) {
  if (muted) return;
  const c = ensureCtx(); if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(end, t0 + seconds);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(g).connect(c.destination);
  osc.start(t0); osc.stop(t0 + seconds + 0.05);
}

export const sfx = {
  click() { tone({ freq: 660, seconds: 0.07, gain: 0.04, type: 'triangle' }); },
  rustle() { playNoise({ seconds: 0.22, from: 4200, to: 1400, gain: 0.10 }); },
  draw() { playNoise({ seconds: 0.16, from: 2600, to: 3600, gain: 0.07 }); },
  fold() {
    playNoise({ seconds: 0.14, from: 5200, to: 900, gain: 0.16 });
    tone({ freq: 880, end: 1320, seconds: 0.16, gain: 0.06, type: 'triangle', delay: 0.03 });
  },
  unfold() {
    playNoise({ seconds: 0.3, from: 900, to: 3800, gain: 0.12 });
    tone({ freq: 520, end: 260, seconds: 0.25, gain: 0.05, type: 'triangle' });
  },
  thunder() {
    playNoise({ seconds: 0.9, from: 220, to: 55, gain: 0.30, type: 'lowpass' });
    tone({ freq: 72, end: 38, seconds: 0.8, gain: 0.16, type: 'sine' });
  },
  strike() { playNoise({ seconds: 0.18, from: 1800, to: 300, gain: 0.14 }); },
  mend() { tone({ freq: 523, seconds: 0.25, gain: 0.05 }); tone({ freq: 784, seconds: 0.3, gain: 0.05, delay: 0.1 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, seconds: 0.35, gain: 0.07, type: 'triangle', delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, seconds: 0.4, gain: 0.07, type: 'triangle', delay: i * 0.16 })); },
};
