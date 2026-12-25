/**
 * Renders the launch film, one frame at a time: npm run film
 * Needs Chrome and ffmpeg. Options: --size=540x675 --fps=60 --out=film/tracklings.mp4 --sound=film/sound.wav --stills=1,5.2,9
 * It films a production build, because the development one draws its own badge in the corner. --dist reuses a build.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const [W, H] = (opt.size ?? '540x675').split('x').map(Number);
const fps = Number(opt.fps ?? 60), stills = opt.stills?.split(',').map(Number), port0 = Number(opt.port ?? 9400);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = opt.frames ?? mkdtempSync(join(tmpdir(), 'film-'));
mkdirSync(work, { recursive: true });

const run = (cmd, args) => new Promise((done, fail) => spawn(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', (c) => (c ? fail(new Error(`${cmd} failed`)) : done())));
const dist = opt.dist ?? mkdtempSync(join(tmpdir(), 'film-site-'));
if (!opt.dist) await run('npx', ['expo', 'export', '-p', 'web', '--output-dir', dist]);
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const site = createServer((q, r) => {
  const path = join(dist, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))), file = existsSync(path) && statSync(path).isFile() ? path : join(dist, 'index.html');
  const size = statSync(file).size, part = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ''), from = part ? Number(part[1]) : 0, to = part?.[2] ? Number(part[2]) : size - 1;
  r.writeHead(part ? 206 : 200, { 'content-type': KINDS[extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }) });
  createReadStream(file, { start: from, end: to }).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((r) => site.once('listening', r));
const url = `http://127.0.0.1:${site.address().port}/?film=render`;

/** Replaces the browser's clock with one we wind by hand. */
const CLOCK = `(() => {
  let now = 0, id = 0, seed = 7, timers = [], frames = [];
  const base = Date.UTC(2027, 0, 8, 6, 30), RealDate = Date, wait = window.setTimeout.bind(window), seen = new WeakMap();
  window.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(base + now); } static now() { return base + now; } };
  performance.now = () => now;
  Object.defineProperty(Event.prototype, 'timeStamp', { get: () => now });
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  window.setTimeout = (f, ms = 0, ...a) => { timers.push({ id: ++id, at: now + Math.max(0, ms), f, a }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { timers.push({ id: ++id, at: now + Math.max(1, ms), every: Math.max(1, ms), f, a }); return id; };
  window.clearTimeout = window.clearInterval = (x) => { timers = timers.filter((t) => t.id !== x); };
  window.requestAnimationFrame = (f) => { frames.push({ id: ++id, f }); return id; };
  window.cancelAnimationFrame = (x) => { frames = frames.filter((t) => t.id !== x); };
  const settle = () => new Promise((r) => wait(r, 0));
  window.wind = async (ms) => {
    const to = now + ms;
    for (;;) {
      const t = timers.filter((x) => x.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!t) break;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers = timers.filter((x) => x !== t);
      t.f(...t.a);
    }
    now = to;
    const due = frames; frames = [];
    for (const x of due) x.f(now);
    await settle(); await settle();
    // CSS transitions follow the same clock.
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { a.pause(); seen.set(a, now); }
      const at = now - seen.get(a), end = a.effect.getComputedTiming().endTime;
      if (at >= end) a.finish(); else a.currentTime = at;
    }
  };
  window.realWait = (ms) => new Promise((r) => wait(r, ms));
})()`;

async function open(n) {
  const dir = mkdtempSync(join(tmpdir(), 'film-chrome-')), port = port0 + n;
  const app = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let tab;
  for (let i = 0; i < 60 && !tab; i++) { await new Promise((r) => setTimeout(r, 200)); tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
  if (!tab) throw new Error('Chrome didn’t start');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const calls = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { calls.get(m.id)?.(m); calls.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') console.error('page error:', (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  };
  const cmd = (method, params = {}) => new Promise((r) => { calls.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }).then((m) => { if (m.error) throw new Error(`${method}: ${m.error.message}`); return m.result; });
  const js = async (expression) => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  await cmd('Runtime.enable'); await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
  await cmd('Page.navigate', { url });
  for (let i = 0; ; i++) { if (await js('window.wind ? window.wind(16).then(() => window.realWait(100)).then(() => !!window.film) : false')) break; if (i > 400) throw new Error('The film didn’t load.'); }
  await js('document.fonts.ready.then(() => true)');
  const about = await js('({ length: window.film.length, cuts: window.film.cuts })');
  return { cmd, js, about, close: async () => { ws.close(); app.kill(); await new Promise((r) => app.once('exit', r)); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } };
}

/** Plays the whole film, but only photographs the frames it was asked for. */
async function shoot({ cmd, js, close }, wants, end) {
  let down = false;
  for (let i = 0; i <= end; i++) {
    const t = i / fps;
    const f = await js(`(async () => { window.film.draw(${t}); await window.wind(${1000 / fps}); window.film.draw(${t}); const v = document.getElementById('clip'); if (v && v.readyState && ${wants(i)}) { const to = Math.min(v.duration - 0.05, Math.max(0, window.film.clip(${t}))); if (Math.abs(v.currentTime - to) > 0.01) { v.currentTime = to; await Promise.race([new Promise((r) => v.addEventListener('seeked', r, { once: true })), window.realWait(1500)]); } } return window.film.finger(${t}); })()`);
    const mouse = (type) => cmd('Input.dispatchMouseEvent', { type, x: f?.x ?? 0, y: f?.y ?? 0, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    if (f?.down && !down) { await mouse('mousePressed'); down = true; }
    else if (f?.down) await mouse('mouseMoved');
    else if (down) { await mouse('mouseReleased'); down = false; }
    if (wants(i)) writeFileSync(join(work, `${String(i).padStart(5, '0')}.jpg`), Buffer.from((await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true })).data, 'base64'));
  }
  await close();
}

const first = await open(0);
if (stills) { const set = new Set(stills.map((s) => Math.round(s * fps))); await shoot(first, (i) => set.has(i), Math.max(...set)); console.log(work); }
else {
  const cuts = [...first.about.cuts, first.about.length].map((s) => Math.round(s * fps));
  await Promise.all(cuts.slice(0, -1).map(async (from, n) => shoot(n ? await open(n) : first, (i) => i >= from && i < cuts[n + 1], cuts[n + 1] - 1)));
  const out = opt.out ?? 'film/tracklings.mp4';
  await run('ffmpeg', ['-y', '-v', 'error', '-framerate', String(fps), '-i', join(work, '%05d.jpg'), ...(opt.sound ? ['-i', opt.sound, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=14', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  console.log(out);
}
site.closeAllConnections(); site.close();
if (!opt.dist) rmSync(dist, { recursive: true, force: true });
