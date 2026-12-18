// Synthesised WebAudio sounds: paper, glass and lantern chimes.
// No audio files, nothing loaded over the network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, delay = 0, slide = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.12, gain = 0.08, delay = 0, freq = 1800 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sounds = {
  click: () => tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }),
  select: () => { noise({ dur: 0.06, gain: 0.05, freq: 2600 }); tone(880, { type: 'triangle', dur: 0.08, gain: 0.05 }); },
  deal: () => noise({ dur: 0.14, gain: 0.07, freq: 1400 }),
  place: () => { noise({ dur: 0.09, gain: 0.1, freq: 900 }); tone(196, { type: 'triangle', dur: 0.14, gain: 0.1, slide: -60 }); },
  keeperPlace: () => { noise({ dur: 0.09, gain: 0.08, freq: 700 }); tone(165, { type: 'triangle', dur: 0.14, gain: 0.09, slide: -40 }); },
  laneWin: () => { tone(784, { dur: 0.22, gain: 0.1 }); tone(1175, { dur: 0.3, gain: 0.08, delay: 0.09 }); },
  laneLose: () => { tone(392, { type: 'triangle', dur: 0.25, gain: 0.09, slide: -120 }); },
  burn: () => noise({ dur: 0.3, gain: 0.09, freq: 500 }),
  victory: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { dur: 0.4, gain: 0.1, delay: i * 0.13 })),
  defeat: () => [440, 349, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, gain: 0.1, delay: i * 0.18 })),
};
