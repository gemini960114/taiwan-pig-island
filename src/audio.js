// Pure Web Audio classical music-box synthesizer evoking "音樂豬舍" (no external audio files needed)
const NOTES = [
  523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
  587.33, 698.46, 880.00, 698.46, // D5 F5 A5 F5
  659.25, 783.99, 987.77, 783.99, // E5 G5 B5 G5
  523.25, 659.25, 783.99, 1046.5, // C5 E5 G5 C6
  698.46, 880.00, 1046.5, 880.00, // F5 A5 C6 A5
  659.25, 783.99, 987.77, 783.99, // E5 G5 B5 G5
  587.33, 698.46, 880.00, 783.99, // D5 F5 A5 G5
  523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
];

let ctx = null;
let master = null;
let timer = null;
let step = 0;
let enabled = false;
const holds = new Set();
const listeners = new Set();

function notify() {
  const held = holds.size > 0;
  listeners.forEach(fn => fn({ enabled, held }));
}

function playNote(freq) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.7);
}

function startLoop() {
  if (timer) return;
  playNote(NOTES[step++ % NOTES.length]);
  timer = setInterval(() => {
    if (!enabled || holds.size > 0) return;
    playNote(NOTES[step++ % NOTES.length]);
  }, 420);
}

function stopLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function setMusic(on) {
  enabled = !!on;
  if (enabled) {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0.45;
        master.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (!holds.size) startLoop();
  } else {
    stopLoop();
  }
  notify();
}

export function hold(reason, on) {
  if (on) holds.add(reason);
  else holds.delete(reason);
  if (enabled) {
    if (holds.size) stopLoop();
    else {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      startLoop();
    }
  }
  notify();
}

export function onMusicChange(fn) {
  listeners.add(fn);
  fn({ enabled, held: holds.size > 0 });
}
