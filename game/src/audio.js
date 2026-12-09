// Synthesised Web Audio effects — no asset files, no network.
let ctx = null;
let master = null;
let noiseBuf = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function noise(dur, filterFreq, gainVal, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gainVal, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur);
}

function tone(freq0, freq1, dur, type, gainVal, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gainVal, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur);
}

export const sfx = {
  till() {
    noise(0.16, 500, 0.5);
    tone(140, 90, 0.12, 'triangle', 0.2);
  },
  plant() {
    tone(520, 640, 0.1, 'sine', 0.3);
    tone(660, 780, 0.12, 'sine', 0.25, 0.08);
  },
  water() {
    noise(0.4, 1400, 0.35);
  },
  harvest() {
    tone(660, 660, 0.09, 'sine', 0.3);
    tone(880, 880, 0.12, 'sine', 0.3, 0.07);
    noise(0.12, 2000, 0.2, 0.05);
  },
  coin() {
    tone(880, 880, 0.09, 'sine', 0.35);
    tone(1318, 1318, 0.16, 'sine', 0.3, 0.08);
  },
  crow() {
    tone(900, 500, 0.12, 'square', 0.12);
    tone(850, 450, 0.12, 'square', 0.12, 0.14);
  },
  sleep() {
    tone(392, 392, 0.2, 'sine', 0.25);
    tone(330, 330, 0.2, 'sine', 0.25, 0.18);
    tone(262, 262, 0.35, 'sine', 0.25, 0.36);
  },
  win() {
    tone(523, 523, 0.15, 'triangle', 0.35);
    tone(659, 659, 0.15, 'triangle', 0.35, 0.14);
    tone(784, 784, 0.3, 'triangle', 0.4, 0.28);
  },
  lose() {
    tone(392, 392, 0.25, 'triangle', 0.3);
    tone(311, 311, 0.25, 'triangle', 0.3, 0.22);
    tone(233, 220, 0.5, 'triangle', 0.3, 0.44);
  },
};
