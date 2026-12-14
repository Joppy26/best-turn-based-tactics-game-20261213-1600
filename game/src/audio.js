// Ember Banner — synthesized sound. No audio files: every effect is a few WebAudio
// oscillators and filtered noise, and a slow plucked-string loop (karplus-ish
// triangle arpeggio over a drone) plays under the battle. Created lazily on the
// first user gesture; M mutes. Screenshot staging never starts the context.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A minor pentatonic wander for the vale: plucks over a low A drone.
const MELODY = [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 196,
  220, 261.63, 440, 392, 329.63, 293.66, 246.94, 220];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startMusic();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.2, filterFreq = 1200, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

function startMusic() {
  if (musicTimer) return;
  const tick = () => {
    if (!ctx) return;
    const note = MELODY[step % MELODY.length];
    tone(note, 1.1, 'triangle', 0.055);
    tone(note * 2, 0.5, 'sine', 0.018);
    if (step % 8 === 0) tone(110, 3.4, 'sine', 0.05); // drone root
    if (step % 8 === 4) tone(164.81, 3.4, 'sine', 0.035); // drone fifth
    step += 1;
    musicTimer = setTimeout(tick, 620);
  };
  tick();
}

export const sfx = {
  select() { tone(660, 0.09, 'triangle', 0.12); tone(880, 0.12, 'triangle', 0.08, null, 0.05); },
  move() { noise(0.16, 0.06, 500); tone(196, 0.14, 'triangle', 0.05, 147); },
  cancel() { tone(392, 0.1, 'triangle', 0.09, 294); },
  sword() { noise(0.14, 0.22, 2800); tone(1244, 0.16, 'square', 0.04, 622); },
  arrow() { noise(0.22, 0.14, 1800); tone(1568, 0.2, 'sine', 0.05, 784); },
  fire() { noise(0.45, 0.24, 700); tone(146, 0.45, 'sawtooth', 0.07, 73); },
  heal() { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.5, 'sine', 0.09, null, i * 0.11)); },
  hurt() { tone(220, 0.18, 'square', 0.08, 110); noise(0.12, 0.12, 900); },
  miss() { noise(0.18, 0.08, 3200); },
  crit() { tone(880, 0.3, 'square', 0.1, 1760); noise(0.3, 0.26, 2400); },
  death() { tone(330, 0.7, 'triangle', 0.14, 55); noise(0.5, 0.1, 400); },
  levelUp() { [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, null, i * 0.1)); },
  phase() { tone(329.63, 0.35, 'triangle', 0.12); tone(493.88, 0.5, 'triangle', 0.12, null, 0.16); },
  enemyPhase() { tone(196, 0.4, 'sawtooth', 0.07); tone(185, 0.6, 'sawtooth', 0.07, null, 0.18); },
  victory() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.8, 'triangle', 0.13, null, i * 0.16)); },
  defeat() { [392, 370, 349.23, 293.66].forEach((f, i) => tone(f, 0.9, 'triangle', 0.12, null, i * 0.24)); },
};
