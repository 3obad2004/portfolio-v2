// Tiny synthesized UI sounds (Web Audio, no files). Off by default; the
// visitor turns them on from the command palette or the terminal (remembered).

let ctx = null;
export const soundOn = () => localStorage.getItem('sound') === 'on';

export function toggleSound() {
  const next = !soundOn();
  localStorage.setItem('sound', next ? 'on' : 'off');
  window.dispatchEvent(new Event('soundchange'));
  if (next) play('on');
  return next;
}

function tone(freq, start, dur, { type = 'sine', gain = 0.05, to } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

const SOUNDS = {
  tick: () => tone(1800, 0, 0.035, { type: 'square', gain: 0.012 }), // cursor locks on
  open: () => { tone(520, 0, 0.09, { gain: 0.04 }); tone(780, 0.07, 0.12, { gain: 0.04 }); },
  close: () => tone(600, 0, 0.12, { gain: 0.035, to: 380 }),
  servo: () => tone(140, 0, 0.18, { type: 'sawtooth', gain: 0.02, to: 260 }), // robot gripper
  key: () => tone(2400, 0, 0.02, { type: 'square', gain: 0.008 }),
  error: () => tone(200, 0, 0.2, { type: 'square', gain: 0.025, to: 120 }),
  on: () => { tone(660, 0, 0.08); tone(990, 0.08, 0.12); },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, { gain: 0.04 })),
};

export function play(name) {
  if (!soundOn() || !SOUNDS[name]) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    SOUNDS[name]();
  } catch { /* audio not available */ }
}
