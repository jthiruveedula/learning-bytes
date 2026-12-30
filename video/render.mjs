#!/usr/bin/env node
// Re-render both course videos into assets/:   node video/render.mjs
// One video:                                    node video/render.mjs trailer
// Single frames for checking (PNG, no encode):  node video/render.mjs trailer --frames /some/dir 2 10 28
// Needs Node 22+, ffmpeg (libsvtav1, libx264) and a Chromium/Chrome binary (set CHROME to pick one).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, '..', 'assets');
const FPS = 30;
const VIDEOS = { trailer: 'vid-storage-trailer', explainer: 'vid-storage-04' };

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const root of [path.join(homedir(), 'Library/Caches/ms-playwright'), path.join(homedir(), '.cache/ms-playwright')]) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root).filter(d => d.startsWith('chromium_headless_shell-')).sort().reverse())
      for (const sub of readdirSync(path.join(root, dir))) {
        const bin = path.join(root, dir, sub, 'chrome-headless-shell');
        if (existsSync(bin)) return bin;
      }
  }
  const app = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (existsSync(app)) return app;
  throw new Error('No Chromium found; set CHROME=/path/to/chrome');
}

async function openStage(scene, profile) {
  const chrome = spawn(findChrome(), ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, fail) => {
    chrome.stderr.on('data', d => { const m = String(d).match(/DevTools listening on ws:\/\/[^:]+:(\d+)/); if (m) ok(m[1]); });
    chrome.on('exit', () => fail(new Error('Chromium exited early')));
  });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  const waiting = new Map(); let id = 0;
  ws.onmessage = e => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  const send = (method, params) => new Promise(ok => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const run = async expression => {
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Page.navigate', { url: `${pathToFileURL(path.join(here, 'stage.html'))}?scene=${scene}` });
  for (let i = 0; !(await run('typeof seek === "function" && document.readyState === "complete"')); i++) {
    if (i > 100) throw new Error(`scene ${scene} did not load`);
    await new Promise(ok => setTimeout(ok, 50));
  }
  const frame = async t => Buffer.from((await run(`seek(${t}); document.getElementById('c').toDataURL('image/png')`)).split(',')[1], 'base64');
  return { duration: await run('DURATION'), frame, close: () => { ws.close(); chrome.kill(); return new Promise(ok => chrome.on('exit', ok)); } };
}

const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

async function main() {
  const [which, flag, outDir, ...times] = process.argv.slice(2);
  for (const scene of which ? [which] : Object.keys(VIDEOS)) {
    if (!VIDEOS[scene]) throw new Error(`unknown video "${scene}": use ${Object.keys(VIDEOS).join(' or ')}`);
    const work = mkdtempSync(path.join(tmpdir(), 'lb-video-'));
    const stage = await openStage(scene, path.join(work, 'profile'));
    try {
      if (flag === '--frames') {
        mkdirSync(outDir, { recursive: true });
        for (const t of times) writeFileSync(path.join(outDir, `${scene}-${t}.png`), await stage.frame(Number(t)));
        continue;
      }
      const master = path.join(work, 'master.mkv');
      const enc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
        '-c:v', 'libx264', '-preset', 'veryfast', '-qp', '0', '-pix_fmt', 'yuv444p', master], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, fail) => enc.on('exit', code => code ? fail(new Error(`ffmpeg ${code}`)) : ok()));
      for (let n = 0; n < stage.duration * FPS; n++)
        if (!enc.stdin.write(await stage.frame(n / FPS))) await new Promise(ok => enc.stdin.once('drain', ok));
      enc.stdin.end();
      await done;
      const out = path.join(assets, VIDEOS[scene]);
      // Settings from docs/roadmap.md section 6, without the audio stream: the videos are silent.
      const common = ['-pix_fmt', 'yuv420p', '-an', '-map_metadata', '-1', '-movflags', '+faststart'];
      ff(['-i', master, '-c:v', 'libsvtav1', '-preset', '6', '-crf', '35', '-g', '150', ...common, `${out}.av1.mp4`]);
      ff(['-i', master, '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-maxrate', '600k', '-bufsize', '1200k', '-profile:v', 'high', ...common, `${out}.h264.mp4`]);
      ff(['-ss', '2', '-i', master, '-frames:v', '1', '-vf', 'scale=640:360', '-q:v', '5', `${out}.jpg`]);
      for (const ext of ['av1.mp4', 'h264.mp4', 'jpg']) {
        const size = statSync(`${out}.${ext}`).size;
        console.log(`${VIDEOS[scene]}.${ext}  ${(size / 1024).toFixed(0)} KB`);
        if (size >= 5e6) throw new Error('over the 5 MB limit');
      }
    } finally {
      await stage.close();
      rmSync(work, { recursive: true, force: true });
    }
  }
}
await main();
