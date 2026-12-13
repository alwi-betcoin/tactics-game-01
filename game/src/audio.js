// Tiny WebAudio bleeps — no audio files. Sounds are short oscillator envelopes;
// the context is created lazily on the first user gesture (browser policy).

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => tone(330, 0.09, 'sine', 0.05, 440),
  hit: () => { tone(180, 0.14, 'square', 0.07, 90); tone(720, 0.06, 'triangle', 0.05); },
  crit: () => { tone(220, 0.2, 'sawtooth', 0.08, 60); tone(1180, 0.12, 'triangle', 0.07); },
  miss: () => tone(500, 0.12, 'sine', 0.045, 260),
  heal: () => { tone(523, 0.14, 'sine', 0.06); setTimeout(() => tone(784, 0.18, 'sine', 0.06), 90); },
  fire: () => tone(140, 0.28, 'sawtooth', 0.07, 420),
  death: () => tone(320, 0.35, 'triangle', 0.08, 70),
  turn: () => { tone(392, 0.12, 'triangle', 0.06); setTimeout(() => tone(587, 0.16, 'triangle', 0.06), 110); },
  enemyTurn: () => { tone(262, 0.14, 'triangle', 0.06); setTimeout(() => tone(196, 0.2, 'triangle', 0.06), 120); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.07), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 170)),
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
