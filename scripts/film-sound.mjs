/** Composes the launch film's soundtrack from scratch, so there is nothing to license. node scripts/film-sound.mjs out.wav */
import { writeFileSync } from 'node:fs';

const R = 48000, START = 1.2, LENGTH = 37, N = R * LENGTH, TAU = Math.PI * 2;
const music = [new Float32Array(N), new Float32Array(N)], fx = [new Float32Array(N), new Float32Array(N)], wet = new Float32Array(N);
let seed = 11; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Adds a voice: `f(s, i)` gives its sample `s` seconds in. */
function add(bus, at, long, vol, pan, send, f) {
  const from = Math.round(at * R), n = Math.min(Math.round(long * R), N - from), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) { const v = f(i / R, i) * vol * Math.min(1, (n - i) / 400); bus[0][from + i] += v * l; bus[1][from + i] += v * r; wet[from + i] += v * send; }
}
const marimba = (bus, at, midi, vol, pan = 0, send = 0.25) => { const f = hz(midi); add(bus, at, 1.3, vol, pan, send, (s) => Math.min(1, s * 900) * (Math.sin(TAU * f * s) * Math.exp(-s * 5.2) + 0.35 * Math.sin(TAU * f * 3.93 * s) * Math.exp(-s * 17) + 0.12 * Math.sin(TAU * f * 9.4 * s) * Math.exp(-s * 42))); };
const kick = (at, vol) => { let p = 0; add(music, at, 0.42, vol, 0, 0, (s) => { p += (46 + 120 * Math.exp(-s * 34)) / R; return Math.sin(TAU * p) * Math.exp(-s * 8.5); }); };
const shaker = (at, vol) => { let was = 0; add(music, at, 0.07, vol, 0.3, 0.05, (s) => { const n = noise(), h = n - was; was = n; return h * Math.min(1, s * 200) * Math.exp(-s * 60); }); };
const clap = (at, vol) => { let a = 0, b = 0; add(music, at, 0.22, vol, -0.1, 0.35, (s) => { const n = noise(); a += (n - a) * 0.45; b += (a - b) * 0.12; return (a - b) * (Math.exp(-s * 24) + 0.6 * Math.exp(-Math.abs(s - 0.012) * 300)); }); };
const bass = (at, midi, long, vol) => { const f = hz(midi); add(music, at, long, vol, 0, 0, (s) => (Math.sin(TAU * f * s) + 0.28 * Math.sin(TAU * f * 2 * s)) * Math.min(1, s * 90) * Math.min(1, (long - s) * 18)); };
const pad = (at, notes, long, vol) => notes.forEach((m, k) => { const f = hz(m); add(music, at, long, vol, (k - 1.5) * 0.35, 0.5, (s) => (Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 1.004 * s) + 0.2 * Math.sin(TAU * f * 2 * s)) * Math.min(1, s * 1.6) * Math.min(1, (long - s) * 1.4)); });
/** Air moving past. `from` and `to` are how bright it is. */
const whoosh = (at, long, vol, from, to, pan = 0) => { let a = 0, b = 0; add(fx, at, long, vol, pan, 0.3, (s) => { const x = s / long, c = from + (to - from) * x; a += (noise() - a) * c; b += (a - b) * c * 0.25; return (a - b) * Math.sin(Math.PI * x) ** 2; }); };
const thud = (at, vol, low = 40) => { let p = 0, a = 0; add(fx, at, 0.9, vol, 0, 0.35, (s) => { p += (low + 95 * Math.exp(-s * 22)) / R; a += (noise() - a) * 0.25; return Math.tanh(1.8 * Math.sin(TAU * p)) * Math.exp(-s * 5.5) + a * Math.exp(-s * 45) * 1.3; }); };
const blip = (at, from, to, long, vol, pan = 0) => { let p = 0; add(fx, at, long, vol, pan, 0.25, (s) => { const x = s / long; p += (from + (to - from) * x) / R; return Math.sin(TAU * p) * Math.sin(Math.PI * Math.min(1, x * 1.02)) ** 0.7; }); };

// A quiet room and a slow bar.
pad(0, [38, 45], 3, 0.07);
for (let i = 1; i < 5; i++) blip(i * 0.6, 900, 900, 0.03, 0.07);
blip(2.42, 1500, 240, 0.58, 0.09);
whoosh(2.3, 0.75, 0.5, 0.05, 0.5);
thud(3, 0.95); [62, 66, 69, 74].forEach((m, k) => marimba(fx, 3.05 + k * 0.045, m, 0.16, (k - 1.5) * 0.3, 0.6));
for (const [m, k] of [[50, 0], [57, 1]]) marimba(fx, 3.5 + k * 0.25, m + 12, 0.14);

// The tune: 120 beats a minute, two bars to a chord. D, B minor, G, A.
const CHORDS = [[50, [62, 66, 69, 73]], [47, [59, 62, 66, 69]], [43, [59, 62, 67, 71]], [45, [57, 61, 64, 69]]];
const LINE = [0, 2, 1, 3, 2, 1, 3, 2], tuneAt = (t) => CHORDS[Math.floor((t - 4) / 2) % 4];
for (let t = 4, i = 0; t < 29.45; t += 0.25, i++) {
  const [root, notes] = tuneAt(t), beat = i % 4, big = t >= 23.5, hushed = t >= 21.3 && t < 23.5;
  if (hushed) continue;
  marimba(music, t, notes[LINE[i % 8]] + (big && i % 2 ? 12 : 0), 0.13 * (beat === 0 ? 1.15 : 0.85), i % 2 ? 0.4 : -0.4, 0.22);
  if (i % 2 === 0) kick(t, i % 4 === 0 || big ? (big ? 0.6 : 0.46) : 0);
  if (t >= 5.95) shaker(t, big ? 0.16 : 0.1);
  if (t >= 7.95 && i % 4 === 2) clap(t, big ? 0.55 : 0.32);
  if (i % 8 === 0) { bass(t, root - 12, 1.7, big ? 0.24 : 0.18); if (t >= 9.5) pad(t, notes, 2.3, big ? 0.032 : 0.02); }
  if (big && i % 8 === 3) bass(t, root, 0.3, 0.16);
}

// Food order.
whoosh(4.2, 1.4, 0.35, 0.35, 0.06);
[5, 5.9, 6.8].forEach((t, k) => blip(t, 420 + k * 90, 640 + k * 90, 0.09, 0.14));
[74, 78, 81, 86].forEach((m, k) => marimba(fx, 7.95 + k * 0.07, m, 0.17, (k - 1.5) * 0.35, 0.6));
// Match.
whoosh(9.35, 0.4, 0.5, 0.1, 0.4); blip(10.36, 300, 520, 0.08, 0.16); whoosh(10.98, 0.3, 0.6, 0.45, 0.1, 0.4);
[[11.14, 0.42, 0.5], [11.42, 0.3, -0.2], [11.8, 0.22, 0]].forEach(([t, v, p]) => { thud(t, v, 85); blip(t, 210, 120, 0.09, v * 0.4, p); });
// Water.
whoosh(12.35, 0.4, 0.5, 0.1, 0.4);
[13.04, 13.64, 14.24].forEach((t, k) => { for (let g = 0; g < 5; g++) blip(t + 0.05 + g * 0.075, 260 + g * 55 + k * 50, 480 + g * 80 + k * 50, 0.06, 0.13, -0.4); });
// Candle.
whoosh(14.85, 0.4, 0.5, 0.1, 0.4); { let was = 0; add(fx, 15.9, 0.8, 0.13, 0, 0.3, (s) => { const n = noise(), h = n - was; was = n; return h * Math.min(1, s * 8) * Math.exp(-s * 4.5); }); }
// Flight: a loop, then late, then cancelled.
whoosh(17.35, 0.4, 0.5, 0.1, 0.4); whoosh(18.15, 0.8, 0.75, 0.06, 0.5, -0.3); blip(18.18, 330, 760, 0.62, 0.05, -0.3);
marimba(fx, 19.52, 65, 0.22); marimba(fx, 19.77, 64, 0.22);
thud(21.3, 0.55, 34); [69, 65, 62, 57].forEach((m, k) => marimba(fx, 21.45 + k * 0.42, m, 0.17, 0, 0.7)); pad(21.3, [38, 45, 53], 2.1, 0.05);
whoosh(22.7, 0.85, 0.7, 0.04, 0.6);
// The wall, and each new colour.
thud(23.5, 0.85); [26, 26.9, 27.8, 28.6].forEach((t, k) => { whoosh(t - 0.1, 0.62, 0.62, 0.12, 0.5, k % 2 ? 0.4 : -0.4); blip(t, 500 + k * 70, 900 + k * 70, 0.12, 0.08); });
// Phone.
whoosh(29.3, 0.7, 0.6, 0.4, 0.08); thud(29.55, 0.4); pad(29.5, [55, 59, 62, 69], 3.2, 0.045); [71, 74, 79].forEach((m, k) => marimba(fx, 30.3 + k * 0.25, m, 0.13, 0.2, 0.6)); marimba(fx, 31, 83, 0.13, 0, 0.6);
// Everyone lands on a note of the scale, then the name.
const SCALE = [50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98];
for (let i = 0; i < 21; i++) { const order = (i * 8) % 21; marimba(fx, 33.02 + order * 0.055, SCALE[order], 0.15, (i % 7 - 3) / 3.6, 0.3); }
whoosh(33.7, 0.78, 0.6, 0.05, 0.6);
thud(34.45, 0.9); [50, 57, 62, 66, 69, 74, 78].forEach((m, k) => marimba(fx, 34.45 + k * 0.03, m, 0.17, (k - 3) * 0.25, 0.8)); pad(34.4, [50, 57, 62, 66], 2.6, 0.075); bass(34.45, 38, 2.3, 0.24);
[86, 90, 93, 98].forEach((m, k) => marimba(fx, 35 + k * 0.12, m, 0.07, (k - 1.5) * 0.5, 0.9));

// A room for it all to ring in.
const room = [new Float32Array(N), new Float32Array(N)];
[[1557, 1617, 1491, 1422], [1580, 1640, 1514, 1445]].forEach((lengths, side) => lengths.forEach((n) => { const d = new Float32Array(n * 2); let at = 0, low = 0; for (let i = 0; i < N; i++) { const v = d[at]; low += (v - low) * 0.42; d[at] = wet[i] * 0.3 + low * 0.82; at = (at + 1) % d.length; room[side][i] += v * 0.3; } }));

const skip = START * R, M = N - skip, out = Buffer.alloc(44 + M * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + M * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(M * 4, 40);
for (let i = skip; i < N; i++) for (let c = 0; c < 2; c++) {
  const end = Math.min(1, (LENGTH - i / R) / 0.8, (i - skip) / 2000);
  out.writeInt16LE(Math.round(Math.tanh((music[c][i] + fx[c][i] + room[c][i]) * 1.15) * 0.92 * end * 32767), 44 + ((i - skip) * 2 + c) * 2);
}
writeFileSync(process.argv[2] ?? 'film/sound.wav', out);
