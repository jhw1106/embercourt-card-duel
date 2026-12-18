// audio.js — every sound is synthesized with WebAudio: card slides, the
// thock of a play, lane clashes, court chimes and the win/lose flourishes.
// No audio files, no network. A quiet ember-crackle pad loops under play.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
}
export const isMuted = () => muted;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  return true;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise({ dur = 0.15, gain = 0.15, from = 3000, to = 600, delay = 0 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, { type: 'triangle', dur: 0.08, gain: 0.08 }),
  deal:   () => noise({ dur: 0.12, gain: 0.10, from: 4200, to: 1400 }),
  play:   () => { noise({ dur: 0.10, gain: 0.16, from: 2600, to: 500 });
                  tone(150, { type: 'sine', dur: 0.14, gain: 0.22, slideTo: 80 }); },
  foePlay:() => { noise({ dur: 0.10, gain: 0.12, from: 1800, to: 420 });
                  tone(120, { type: 'sine', dur: 0.14, gain: 0.16, slideTo: 70 }); },
  pass:   () => tone(330, { type: 'triangle', dur: 0.16, gain: 0.10, slideTo: 247 }),
  court:  (suit) => {
    const base = { ember: 740, tide: 587, grove: 659, gale: 988 }[suit] || 880;
    [1, 1.335, 1.782].forEach((ratio, i) =>
      tone(base * ratio, { type: 'triangle', dur: 0.35, gain: 0.12, delay: i * 0.07 }));
  },
  shatter:() => { noise({ dur: 0.3, gain: 0.2, from: 6000, to: 900 });
                  tone(2093, { type: 'square', dur: 0.2, gain: 0.05, slideTo: 740 }); },
  clash:  () => { noise({ dur: 0.35, gain: 0.22, from: 900, to: 160 });
                  tone(98, { type: 'sawtooth', dur: 0.4, gain: 0.14, slideTo: 49 }); },
  hurt:   () => tone(196, { type: 'sawtooth', dur: 0.3, gain: 0.12, slideTo: 130 }),
  heal:   () => [523, 659, 784].forEach((f, i) =>
                  tone(f, { type: 'sine', dur: 0.3, gain: 0.10, delay: i * 0.06 })),
  win:    () => [523, 659, 784, 1046, 1318].forEach((f, i) =>
                  tone(f, { type: 'triangle', dur: 0.55, gain: 0.16, delay: i * 0.11 })),
  lose:   () => [392, 370, 349, 311].forEach((f, i) =>
                  tone(f, { type: 'triangle', dur: 0.6, gain: 0.15, delay: i * 0.16 })),
  click:  () => tone(520, { type: 'triangle', dur: 0.06, gain: 0.07 }),
};

// A low, slow-breathing pad: two detuned triangles through a soft filter.
export function startPad() {
  if (!ensure() || padNodes) return;
  const g = ctx.createGain(); g.gain.value = 0.028;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const oscs = [110, 164.8, 220].map((f) => {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    o.connect(filter); o.start(); return o;
  });
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(filter.frequency); lfo.start();
  filter.connect(g).connect(master);
  padNodes = { oscs, lfo, g };
}
