// Background music player for 望春風 (Wang Chun Feng) MP3
const TRACK = 'assets/audio/wangchunfeng.mp3';
const VOLUME = .55;

let player = null;
let fadeTimer = null;
let enabled = false;
const holds = new Set();
const listeners = new Set();

function notify() {
  const held = holds.size > 0;
  listeners.forEach(fn => fn({ enabled, held }));
}

function getAudio() {
  if (!player) {
    player = new Audio(TRACK);
    player.loop = true;
    player.preload = 'none';
    player.volume = 0;
  }
  return player;
}

function fade(to, ms = 800) {
  const a = getAudio();
  clearInterval(fadeTimer);
  const from = a.volume;
  const start = performance.now();
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (performance.now() - start) / ms);
    a.volume = from + (to - from) * k;
    if (k >= 1) {
      clearInterval(fadeTimer);
      fadeTimer = null;
      if (to === 0) a.pause();
    }
  }, 30);
}

function startPlayback() {
  const a = getAudio();
  a.play().then(() => fade(VOLUME, 900)).catch(() => {});
}

// Resolves true only when the MP3 is actually served as audio
const musicAvailable = fetch(TRACK, { method: 'HEAD' })
  .then(r => r.ok && (r.headers.get('content-type') ?? '').includes('audio'))
  .catch(() => false);

export function setMusic(on) {
  enabled = !!on;
  notify();
  if (enabled && !holds.size) startPlayback();
  else if (player && !player.paused) fade(0, 450);
}

export function hold(reason, on) {
  if (on) holds.add(reason);
  else holds.delete(reason);
  notify();
  if (holds.size) {
    if (player && !player.paused) fade(0, 400);
  } else if (enabled) {
    startPlayback();
  }
}

export function onMusicChange(fn) {
  listeners.add(fn);
  fn({ enabled, held: holds.size > 0 });
}

export { musicAvailable };
