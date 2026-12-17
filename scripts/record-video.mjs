import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const TMP = path.join(ROOT, 'scripts', '.tmp-video');
const VIDEOS = path.join(ROOT, 'videos');
const OUT_MP4 = path.join(VIDEOS, 'taiwan-pig-island-intro.mp4');
const OUT_SRT = path.join(VIDEOS, 'taiwan-pig-island-intro.srt');
const BGM_MP3 = path.join(ROOT, 'public', 'assets', 'audio', 'wangchunfeng.mp3');
const AUDIO_ONLY = process.argv.includes('--audio-only');

const FPS = 30;
const DT = 1 / FPS;
const VOICE = 'zh-TW-HsiaoChenNeural';
const TTS_RATE = '+12%';

const SEGMENTS = [
  {
    id: 'intro',
    text: '歡迎來到台灣養豬島，帶你看見現代化台灣豬！',
  },
  {
    id: 'stats',
    text: '全台五百二十萬頭毛豬，雲林屏東彰化名列前三。',
  },
  {
    id: 'yunlin',
    text: '雲林台全以古典樂養豬，打造一條龍快樂豬。',
  },
  {
    id: 'changhua',
    text: '彰化漢寶結合光電沼氣，取得全台首座碳權。',
  },
  {
    id: 'pingtung',
    text: '屏東復育平埔黑豬，東海豐更獲循環經濟認證。',
  },
  {
    id: 'hualien',
    text: '花蓮玉里蓮貞牧場，首創網室與無抗飼養。',
  },
  {
    id: 'outro',
    text: '日夜光影與即時搜尋，一起探索永續台灣豬！',
  },
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome or Edge executable.');
}

function probeDuration(file) {
  const out = execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    file,
  ], { encoding: 'utf8' });
  return parseFloat(out.trim());
}

function fmtSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

function fmtAssTime(sec) {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const r = cs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(r).padStart(2, '0')}`;
}

function generateSubtitles(scenes) {
  const srt = scenes.map((sc, i) => (
    `${i + 1}\n${fmtSrtTime(sc.speechStart)} --> ${fmtSrtTime(sc.speechEnd)}\n${sc.text}\n`
  )).join('\n');
  fs.writeFileSync(OUT_SRT, srt, 'utf8');

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Microsoft JhengHei,44,&H00FFFFFF,&H000000FF,&H00141210,&H80000000,-1,0,0,0,100,100,1,0,1,3.2,1.5,2,40,480,38,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const lines = scenes.map(sc => (
    `Dialogue: 0,${fmtAssTime(sc.speechStart)},${fmtAssTime(sc.speechEnd)},Default,,0,0,0,,${sc.text}`
  )).join('\n');
  fs.writeFileSync(path.join(TMP, 'subs.ass'), header + lines + '\n', 'utf8');
}

function synthesizeBgmWav(filePath, durationSec) {
  const sr = 44100;
  const totalSamples = Math.ceil(durationSec * sr);
  const buf = Buffer.alloc(44 + totalSamples * 4);

  // WAV header (44100Hz, 16-bit, stereo)
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + totalSamples * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(totalSamples * 4, 40);

  // Gentle music-box arpeggio in C major
  const melody = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 698.46, 880.00, 698.46,
    659.25, 783.99, 987.77, 783.99,
    523.25, 659.25, 783.99, 1046.5,
    698.46, 880.00, 1046.5, 880.00,
    659.25, 783.99, 987.77, 783.99,
    587.33, 698.46, 880.00, 783.99,
    523.25, 659.25, 783.99, 659.25,
  ];
  const bassNotes = [130.81, 146.83, 164.81, 130.81, 174.61, 164.81, 146.83, 130.81];
  const stepDur = 0.44;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sr;
    const noteIdx = Math.floor(t / stepDur);
    const localT = t - noteIdx * stepDur;
    const freq = melody[noteIdx % melody.length];
    const barIdx = Math.floor(noteIdx / 4);
    const bassFreq = bassNotes[barIdx % bassNotes.length];

    const env = Math.min(1, localT / 0.018) * Math.exp(-localT * 4.5);
    const chime = (Math.sin(2 * Math.PI * freq * t) * 0.72 + Math.sin(4 * Math.PI * freq * t) * 0.14) * env;

    const barT = t - barIdx * (stepDur * 4);
    const padEnv = Math.min(1, barT / 0.18) * Math.exp(-barT * 0.8);
    const pad = Math.sin(2 * Math.PI * bassFreq * t) * 0.32 * padEnv;

    const fade = Math.min(1, t / 0.6) * Math.min(1, Math.max(0, (durationSec - t) / 1.8));
    const sample = Math.max(-0.95, Math.min(0.95, (chime * 0.45 + pad * 0.35) * fade));
    const v = Math.round(sample * 32767);
    buf.writeInt16LE(v, 44 + i * 4);
    buf.writeInt16LE(v, 44 + i * 4 + 2);
  }
  fs.writeFileSync(filePath, buf);
}

async function ensureServer() {
  const url = 'http://127.0.0.1:5173/';
  try {
    const res = await fetch(url);
    if (res.ok) return { url, proc: null };
  } catch {}

  console.log('Starting temporary Vite dev server...');
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn('node', [viteBin, '--host', '127.0.0.1', '--port', '5173', '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: false,
  });

  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 300));
    try {
      const res = await fetch(url);
      if (res.ok) return { url, proc };
    } catch {}
  }
  proc.kill();
  throw new Error('Vite dev server failed to start on port 5173.');
}

async function launchWithWebGL(chromePath, url) {
  const configs = [
    ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
    ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  ];

  for (const glArgs of configs) {
    const browser = await chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', ...glArgs],
    });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(`${url}?capture=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForFunction(() => window.__booted === true && !!window.__capture, { timeout: 15000 });
      await page.waitForSelector('#loading.done', { timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      const hasCanvas = await page.evaluate(() => {
        const c = document.querySelector('#stage canvas');
        return !!c && (c.getContext('webgl2') || c.getContext('webgl')) !== null;
      });
      if (hasCanvas) {
        console.log('Browser launched with WebGL:', glArgs.join(' '));
        return { browser, page };
      }
    } catch {}
    await browser.close();
  }
  throw new Error('Unable to initialize WebGL in headless Chrome.');
}

async function main() {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(VIDEOS, { recursive: true });

  // 1. Generate narration clips via edge-tts
  console.log('1/5 Generating Taiwanese Mandarin narration via edge-tts...');
  for (let i = 0; i < SEGMENTS.length; i++) {
    const mp3 = path.join(TMP, `seg-${i + 1}.mp3`);
    execFileSync('edge-tts', [
      '--voice', VOICE,
      `--rate=${TTS_RATE}`,
      '--text', SEGMENTS[i].text,
      '--write-media', mp3,
    ], { stdio: 'inherit' });
    SEGMENTS[i].file = mp3;
    SEGMENTS[i].dur = probeDuration(mp3);
  }

  // 2. Compute exact scene timeline (target 33-39 seconds)
  let gap = 0.45;
  const rawSpeechSum = SEGMENTS.reduce((s, x) => s + x.dur, 0);
  if (rawSpeechSum + 0.6 + 1.2 + gap * (SEGMENTS.length - 1) > 39.0) gap = 0.25;
  if (rawSpeechSum + 0.6 + 1.2 + gap * (SEGMENTS.length - 1) < 31.5) gap = 0.65;

  const scenes = [];
  let cursor = 0.6;
  for (let i = 0; i < SEGMENTS.length; i++) {
    const speechStart = cursor;
    const speechEnd = speechStart + SEGMENTS[i].dur;
    const sceneStart = i === 0 ? 0 : speechStart - gap * 0.4;
    const sceneEnd = i === SEGMENTS.length - 1 ? speechEnd + 1.4 : speechEnd + gap * 0.6;
    scenes.push({
      ...SEGMENTS[i],
      speechStart,
      speechEnd,
      sceneStart,
      sceneEnd,
    });
    cursor = speechEnd + gap;
  }
  const totalDuration = scenes.at(-1).sceneEnd;
  const totalFrames = Math.ceil(totalDuration * FPS);
  console.log(`Planned duration: ${totalDuration.toFixed(2)}s (${totalFrames} frames @ ${FPS}fps)`);
  if (totalDuration < 30 || totalDuration > 40) {
    throw new Error(`Planned duration ${totalDuration.toFixed(2)}s is outside target 30–40s range.`);
  }
  scenes.forEach((sc, i) => {
    console.log(`  Scene ${i + 1} [${sc.id}]: ${sc.sceneStart.toFixed(2)}s -> ${sc.sceneEnd.toFixed(2)}s (speech ${sc.dur.toFixed(2)}s)`);
  });

  // 3. Generate subtitles + 望春風 BGM (or fallback synth) + master mixed audio
  console.log('2/5 Generating subtitles and mixing BGM + voiceover...');
  generateSubtitles(scenes);
  let bgmPath = BGM_MP3;
  let bgmVol = 0.20;
  if (!fs.existsSync(bgmPath)) {
    bgmPath = path.join(TMP, 'bgm.wav');
    synthesizeBgmWav(bgmPath, totalDuration + 0.5);
    bgmVol = 0.16;
  }

  const audioOut = path.join(TMP, 'audio.m4a');
  const ffmpegInputs = ['-y', '-i', bgmPath];
  scenes.forEach(sc => ffmpegInputs.push('-i', sc.file));

  const filterParts = [
    `[0:a]atrim=0:${(totalDuration + 0.5).toFixed(2)},asetpts=PTS-STARTPTS,volume=${bgmVol},afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(0, totalDuration - 1.8).toFixed(2)}:d=1.8[bgm]`,
  ];
  const mixInputs = ['[bgm]'];
  scenes.forEach((sc, i) => {
    const delayMs = Math.round(sc.speechStart * 1000);
    filterParts.push(`[${i + 1}:a]adelay=${delayMs}|${delayMs},volume=1.15[s${i}]`);
    mixInputs.push(`[s${i}]`);
  });
  filterParts.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0,alimiter=limit=0.95[aout]`);

  execFileSync('ffmpeg', [
    ...ffmpegInputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[aout]',
    '-t', totalDuration.toFixed(3),
    '-c:a', 'aac',
    '-b:a', '192k',
    audioOut,
  ], { stdio: 'inherit' });

  if (AUDIO_ONLY && fs.existsSync(OUT_MP4)) {
    console.log('3/5 Remixing audio onto existing 1080p video (--audio-only)...');
    const remux = path.join(TMP, 'remux.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-i', OUT_MP4,
      '-i', audioOut,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'copy',
      '-shortest',
      '-movflags', '+faststart',
      remux,
    ], { stdio: 'inherit' });
    fs.copyFileSync(remux, OUT_MP4);
    fs.rmSync(TMP, { recursive: true, force: true });
    console.log(`\nDone! Remixed audio on:\n  Video: ${OUT_MP4}`);
    return;
  }

  // 4. Launch browser and capture deterministic 30fps frames
  console.log('3/5 Launching headless Chrome and recording 1920x1080 @ 30fps...');
  const chromePath = findChrome();
  const { url, proc: viteProc } = await ensureServer();
  const { browser, page } = await launchWithWebGL(chromePath, url);

  try {
    // Warm up 6 frames & verify valid rendering
    await page.evaluate(() => {
      document.querySelector('#btnMusic')?.classList.remove('hint');
      for (let i = 0; i < 6; i++) window.__capture.step(1 / 30);
    });
    const probeShot = await page.screenshot({ type: 'jpeg', quality: 90 });
    if (probeShot.length < 25000) {
      throw new Error(`Initial screenshot unexpectedly small (${probeShot.length} bytes); WebGL may be blank.`);
    }

    const rawVideo = path.join(TMP, 'raw.mp4');
    const ff = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      rawVideo,
    ], { stdio: ['pipe', 'ignore', 'inherit'] });

    const ffDone = new Promise((resolve, reject) => {
      ff.on('exit', code => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
    });

    // Choreography triggers keyed by frame number
    const fS = sec => Math.round(sec * FPS);
    const triggers = new Map([
      [0, () => { window.__capture.setTime('day'); }],
      [fS(scenes[1].sceneStart), () => window.__capture.selectCounty('雲林縣')],
      [fS((scenes[1].sceneStart + scenes[1].sceneEnd) * 0.48), () => document.querySelector('#btnFlyBoard')?.click()],
      [fS(scenes[2].sceneStart), () => window.__capture.select('farm:yunlin-tachuan')],
      [fS(scenes[3].sceneStart), () => window.__capture.select('farm:changhua-hanbao')],
      [fS(scenes[4].sceneStart), () => window.__capture.select('farm:pingtung-chunfacheng')],
      [fS((scenes[4].sceneStart + scenes[4].sceneEnd) * 0.50), () => window.__capture.select('farm:pingtung-donghaifeng')],
      [fS(scenes[5].sceneStart), () => window.__capture.select('farm:hualien-lianzhen')],
      [fS(scenes[6].sceneStart), () => { window.__capture.goHome(); window.__capture.setTime('dusk'); }],
      [fS(scenes[6].sceneStart + 1.1), () => { window.__capture.setTime('night'); window.__capture.setRain(true, false); }],
      [fS(scenes[6].sceneStart + 3.1), () => { window.__capture.setRain(false, true); window.__capture.setTime('day'); window.__capture.setBird(true); }],
    ]);

    const s1End = fS(scenes[1].sceneStart);
    const s6Start = fS(scenes[6].sceneStart);

    for (let frame = 0; frame < totalFrames; frame++) {
      const action = triggers.get(frame);
      const orbitAngle = frame < s1End ? 0.0020 : frame >= s6Start ? -0.0018 : 0.0012;

      if (action) {
        await page.evaluate(action);
      }
      await page.evaluate(({ dt, dAng }) => {
        window.__capture.orbit(dAng);
        window.__capture.step(dt);
      }, { dt: DT, dAng: orbitAngle });

      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) {
        await new Promise(resolve => ff.stdin.once('drain', resolve));
      }

      if (frame % 150 === 0 || frame === totalFrames - 1) {
        console.log(`  Captured frame ${frame + 1}/${totalFrames} (${((frame + 1) / totalFrames * 100).toFixed(0)}%)`);
      }
    }
    ff.stdin.end();
    await ffDone;

    // 5. Final composite with burned-in Traditional Chinese ASS subtitles & fade in/out
    console.log('4/5 Burning in Traditional Chinese subtitles and muxing master audio...');
    const fadeOutSt = Math.max(0, totalDuration - 0.8).toFixed(2);
    execFileSync('ffmpeg', [
      '-y',
      '-i', 'raw.mp4',
      '-i', 'audio.m4a',
      '-vf', `ass=subs.ass,fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeOutSt}:d=0.8`,
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'copy',
      '-movflags', '+faststart',
      OUT_MP4,
    ], { cwd: TMP, stdio: 'inherit' });

    console.log('5/5 Cleaning up temporary files...');
  } finally {
    await browser.close();
    if (viteProc) viteProc.kill();
    fs.rmSync(TMP, { recursive: true, force: true });
  }

  console.log(`\nDone! Generated:\n  Video: ${OUT_MP4}\n  SRT:   ${OUT_SRT}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
