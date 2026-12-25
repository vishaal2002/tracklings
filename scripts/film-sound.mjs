/**
 * The launch film's score, written for a small orchestra. Usage: node scripts/film-sound.mjs film/sound.wav
 * The notes below were written for this film. The instruments are real recordings from Versilian Studios
 * (VSCO 2 Community Edition and VCSL), which are in the public domain (CC0), so the film can be posted anywhere.
 * They are downloaded into film/orchestra the first time, about 270 MB.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const R = 48000, START = 1.2, LENGTH = 43.2, N = Math.round(R * LENGTH), TAU = Math.PI * 2;
const STEPS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n) => { const [, a, o] = /^([A-G]#?)(-?\d)$/.exec(n); return STEPS[a] + 12 * (Number(o) + 1); };
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const noise = () => rnd() * 2 - 1;

// The players. [library, file, recorded notes, { gain, pan, send to the hall, octave the files are named in }]
const O = 'VSCO-2-CE', P = 'VCSL', G = 'G2 A2 B2 D3 F#3 A3 C4 E4 G4 B4 D5', VA = 'C2 D2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5', VC = 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4';
const PLAYERS = {
  violins: [O, 'Strings/Violin Section/susVib/VlnEns_susVib_{n}_v2', G, { gain: 1, pan: -0.35, send: 0.4 }],
  pizz: [O, 'Strings/Violin Section/Pizz/VlnEns_Pizz_{n}_v2_rr{r}', G, { gain: 1.15, pan: -0.25, send: 0.3 }],
  violinsShort: [O, 'Strings/Violin Section/Spic/VlnEns_Spic_{n}_v2_rr{r}', G, { gain: 0.8, pan: -0.35, send: 0.3 }],
  tremolo: [O, 'Strings/Violin Section/Trem/VlnEns_Trem_{n}_v1', G, { gain: 0.6, pan: -0.3, send: 0.45 }],
  violas: [O, 'Strings/Viola Section/susvib/ViolaEns_susvib_{n}_v2_1', VA, { gain: 0.7, pan: 0.1, send: 0.4 }],
  violasShort: [O, 'Strings/Viola Section/spic/Violas_spic_{n}_v2_rr{r}', VA.replace(' D2', ''), { gain: 0.7, pan: 0.1, send: 0.28 }],
  cellos: [O, 'Strings/Cello Section/susvib/susvib_{n}_v3_1', VC, { gain: 0.8, pan: 0.3, send: 0.38 }],
  cellosShort: [O, 'Strings/Cello Section/spic/spic_{n}_v2_RR{r}', VC, { gain: 0.8, pan: 0.3, send: 0.24 }],
  cellosPizz: [O, 'Strings/Cello Section/pizzT/pizzT_{n}_v2_RR{r}', VC, { gain: 0.8, pan: 0.25, send: 0.25 }],
  bassPizz: [O, 'Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_{n}_v3_rr{r}', 'F#0 G0 A#0 C1 E1', { gain: 1.1, pan: 0.05, send: 0.14 }],
  basses: [O, 'Strings/Solo Contrabass/SusVib/BKCtbss_SusVib_{n}_v3_rr1', 'F#0 G0 A#0 C1 D1 E1 F#1 G#1 A1', { gain: 0.8, pan: 0.05, send: 0.2 }],
  horn: [O, 'Brass/F Horn/sus/MOHorn_sus_{n}_v3_1', 'G1 A#1 D2 F2 A2 C3', { gain: 0.55, pan: -0.2, send: 0.5 }],
  hornShort: [O, 'Brass/F Horn/stac/MOHorn_stac_{n}_v3_rr{r}', 'A#1 D2 F2 A2 C3 D4', { gain: 0.7, pan: -0.2, send: 0.42 }],
  trombone: [O, 'Brass/Tenor Trombone/sus/tenortbn_sus_{n}_v3_1', 'D#1 F1 A#1 D2 F2 C3 F3', { gain: 0.6, pan: 0.35, send: 0.4 }],
  tromboneShort: [O, 'Brass/Tenor Trombone/stac/tenortbn_stac_{n}_v3_rr{r}', 'F1 A#1 F2 A#2 D3 F3', { gain: 0.72, pan: 0.35, send: 0.35 }],
  trumpet: [O, 'Brass/Trumpet/sus/Sum_SHTrumpet_sus_{n}_v3_rr1', 'A2 C3 D#3 G3 A#3 D4 F4 A4 C5', { gain: 0.5, pan: 0.15, send: 0.45 }],
  trumpetShort: [O, 'Brass/Trumpet/stac/Sum_SHTrumpet_stac_{n}_v3_rr{r}', 'A2 C3 D#3 G3 A#3 D4 F4 A4 C5', { gain: 0.55, pan: 0.15, send: 0.38 }],
  flute: [O, 'Woodwinds/Flute/susvib/LDFlute_susvib_{n}_v1_1', 'C3 E3 A3 C4 E4 A4 C5 E5 A5', { gain: 0.6, pan: -0.08, send: 0.42 }],
  fluteShort: [O, 'Woodwinds/Flute/stac/LDFlute_stac_{n}_v2_rr{r}', 'A3 C4 E4 A4 C5 E5 A5', { gain: 0.6, pan: -0.08, send: 0.38 }],
  clarinetShort: [O, 'Woodwinds/Clarinet/stac/DCClar_stac_{n}_v2_rr{r}_sum', 'D2 F2 A#2 D3 F3 A#3 D4 F4 A#4 D5', { gain: 0.62, pan: 0.12, send: 0.32 }],
  clarinet: [O, 'Woodwinds/Clarinet/susLong/DCClar_susLong_{n}_v2_rr1_sum', 'D2 F2 A#2 D3 F3 A#3 D4 F4 A#4 D5', { gain: 0.6, pan: 0.12, send: 0.42 }],
  bassoonShort: [O, 'Woodwinds/Bassoon/stac/PSBassoon_{n}_v2_rr{r}', 'A#0 D1 F1 A1 C2 E2 G2 A2 C3 E3 G3', { gain: 0.65, pan: 0.2, send: 0.3 }],
  bassoon: [O, 'Woodwinds/Bassoon/vib/PSBassoon_{n}_v2_1', 'G1 A1 C2 G2 A2 C3 E3 G3', { gain: 0.65, pan: 0.15, send: 0.45 }],
  harp: [O, 'Strings/Harp/KSHarp_{n}_mf', 'D2 F2 A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6 A6', { gain: 0.7, pan: -0.45, send: 0.4, octave: 0 }],
  piano: [P, 'Chordophones/Zithers/Upright Piano, Knight/Sustains/Player_vl2_rr1_{n}', 'C#1 F1 A1 C#2 F2 A2 C#3 F3 A3 C#4 F4 A4 C#5', { gain: 0.8, pan: 0, send: 0.35 }],
  marimba: [P, 'Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_{n}_med_01', 'F1 C2 G2 B2 F3 C4 G4 B4 F5', { gain: 1, pan: 0.3, send: 0.25 }],
  glock: [P, 'Idiophones/Struck Idiophones/Glockenspiel/glock_medium_{n}_01', 'G4 C5 G5 C6 G6 C7', { gain: 0.34, pan: 0.4, send: 0.45 }],
  chimes: [P, 'Idiophones/Struck Idiophones/Hand Chimes/sus_{n}_r01_main', 'C3 E3 G#3 C4 E4 G#4 C5 E5 G#5', { gain: 0.55, pan: 0.1, send: 0.5 }],
};
// Drums and one-offs: [library, file, takes, { gain, pan, send, and the pitch it sounds, if it has one }]
const S = 'Idiophones/Struck Idiophones/', M = 'Membranophones/Struck Membranophones/';
const DRUMS = {
  bigDrum: [P, `${M}Bass Drum 1/BDrumNew_hit_v7_rr{r}_Sum`, 2, { gain: 0.95, send: 0.22 }],
  cajon: [P, `${S}Cajon/Cajon_hit1_fff_rr{r}`, 2, { gain: 0.5, send: 0.1 }],
  slap: [P, `${S}Cajon/Cajon_hit3_f_rr{r}`, 2, { gain: 0.36, send: 0.14, pan: -0.1 }],
  claps: [P, `${S}Claps/Clap_rr{r}`, 6, { gain: 0.4, send: 0.24, pan: -0.12 }],
  shakerDown: [P, `${S}Shaker, Small/Mid_ShakerHighFaster_Down_rr{r}`, 2, { gain: 0.14, send: 0.06, pan: 0.35 }],
  shakerUp: [P, `${S}Shaker, Small/Mid_ShakerHighFaster_Up_rr{r}`, 2, { gain: 0.14, send: 0.06, pan: 0.35 }],
  tambourine: [P, `${S}Tambourine 1/Tamb1_Hit_v2_rr1_Mid`, 1, { gain: 0.16, send: 0.14, pan: 0.3 }],
  snare: [P, `${M}Snare Drum, Modern 1/Snare2_HitSN_v9_rr{r}_Mid`, 2, { gain: 0.42, send: 0.2 }],
  snareRoll: [P, `${M}Snare Drum, Modern 1/Snare2_rollSN_v4_rr1_Mid`, 1, { gain: 0.2, send: 0.22 }],
  hat: [P, `${S}Hi-Hat Cymbal/HiHat_HitC_v4_rr{r}_Mid`, 2, { gain: 0.16, send: 0.06, pan: 0.25 }],
  timpani: [P, `${M}Timpani 1/Hit/Timpani3_Hit_v4_rr1_Sum`, 1, { gain: 0.75, send: 0.35, pan: 0.1, pitch: 50 }],
  timpaniRoll: [P, `${M}Timpani 1/Roll/Timpani2_Roll_v5_rr1_Sum`, 1, { gain: 0.5, send: 0.35, pan: 0.1, pitch: 47.6 }],
  crash: [P, `${S}Clash Cymbals 1/cymbal_crash1_ff2`, 1, { gain: 0.34, send: 0.3, pan: -0.1 }],
  splash: [P, `${S}Suspended Cymbal 1/susCymb1_hit_f1`, 1, { gain: 0.24, send: 0.3, pan: 0.2 }],
  swell: [P, `${S}Suspended Cymbal 1/susCymb1_cresc_1.5s`, 1, { gain: 0.36, send: 0.3, pan: -0.1 }],
  chimeTree: [P, `${S}Mark Trees/Legacy/windchimes_fastAsc1`, 1, { gain: 0.16, send: 0.4, pan: 0.3 }],
  wood: [P, `${S}Woodblock/wood_click_f_rr{r}`, 2, { gain: 0.2, send: 0.25, pan: -0.2 }],
};

/* ---------- The score. Times are in seconds; a beat is 0.5. ---------- */
const events = [];
const note = (who, at, pitch, long, vol = 0.7, more = {}) => events.push({ who, at, pitch: typeof pitch === 'string' ? midi(pitch) : pitch, long, vol, ...more });
const drum = (who, at, vol = 0.7, more = {}) => events.push({ who, at, vol, ...more });
/** Plays 'D5:1 r:2 F#5:3', each number counting `unit` seconds. */
const line = (who, at, text, { vol = 0.7, up = 0, unit = 0.25, long = 1.06, every = null } = {}) => { let t = at; for (const w of text.trim().split(/\s+/)) { const [n, d = '1'] = w.split(':'), s = Number(d) * unit; if (n !== 'r') note(who, t, midi(n) + up, every ?? s * long, vol * (Math.abs((t * 2) % 1) < 0.01 ? 1.08 : 0.94)); t += s; } };
const chord = (who, at, names, long, vol, more) => names.split(' ').forEach((n, i) => note(who, at + (more?.roll ?? 0) * i, n, long, vol, more));
const run = (who, at, names, gap, vol, long = 0.5) => names.split(' ').forEach((n, i, all) => note(who, at + i * gap, n, long, vol * (0.7 + 0.3 * i / all.length)));

// 1.2 to 3: an empty hall and a clock. Then the bowl drops.
chord('tremolo', 0.6, 'D4 A4', 2.35, 0.3, { swell: 0.8 }); note('basses', 0.6, 'D2', 2.35, 0.4, { swell: 0.8 });
[1.5, 2, 2.5].forEach((t, i) => { drum('wood', t, 0.55, { take: 1 + (i % 2) }); note('pizz', t, 'D4', 0.4, 0.4); });
run('harp', 2.52, 'A5 F5 D5 B4 G4 E4 C4 A3 F3', 0.052, 0.55, 0.4);
drum('bigDrum', 3, 1); note('timpani', 3, 'D3', 2, 0.9); drum('splash', 3, 0.8); drum('slap', 3, 0.8);
chord('tromboneShort', 3, 'D2 A2', 0.5, 0.7); chord('cellosShort', 3, 'D2 D3', 0.6, 0.9); chord('hornShort', 3, 'F#3 A3 D4', 0.5, 0.6);
line('pizz', 3.25, 'A4:1 D5:1 F#5:1', { vol: 0.6, every: 0.6 }); run('glock', 3.5, 'D6 F#6 A6 D7', 0.0625, 0.45, 1.2); chord('pizz', 4 - 0.25, 'A4 E5', 0.4, 0.5);

/** The tune, four bars. Everything grows out of this. */
const TUNE = ['D5:1 F#5:1 A5:2 F#5:1 A5:1 B5:2', 'A5:2 E5:1 C#5:1 E5:3 r:1', 'D5:1 F#5:1 B5:2 A5:1 G5:1 F#5:1 E5:1', 'D5:1 F#5:1 A5:2 F#5:1 A5:1 D6:2'];
const oom = (t, low, high, notes, vol = 0.7) => { note('bassPizz', t, low, 0.9, vol); note('bassPizz', t + 1, high, 0.9, vol * 0.9); [0.5, 1.5].forEach((d) => chord('cellosPizz', t + d, notes, 0.5, vol * 0.55)); };

// 4 to 10: the ride. Plucked strings, a clarinet, a shaker joining in.
[[4, 'D2', 'A1', 'F#3 A3 D4'], [6, 'C#2', 'A1', 'E3 A3 C#4'], [8, 'B1', 'F#1', 'D3 F#3 B3']].forEach(([t, a, b, c]) => oom(t, a, b, c)); note('bassPizz', 9, 'G1', 0.9, 0.7);
TUNE.slice(0, 3).forEach((bar, i) => { line('pizz', 4 + i * 2, bar, { vol: 0.85, every: 0.7 }); line('clarinetShort', 4 + i * 2, bar, { vol: i ? 0.55 : 0.4, up: -12 }); if (i) line('fluteShort', 4 + i * 2, bar, { vol: 0.42 }); });
for (let t = 4, i = 0; t < 10; t += 0.25, i++) { note('marimba', t, [['D4', 'A4', 'F#4', 'A4'], ['C#4', 'A4', 'E4', 'A4'], ['D4', 'B4', 'F#4', 'B4']][Math.floor((t - 4) / 2)][i % 4], 0.6, 0.3 + (i % 4 ? 0 : 0.1)); if (t >= 5) drum(i % 2 ? 'shakerUp' : 'shakerDown', t, i % 4 === 2 ? 0.85 : 0.55); }
for (let t = 6; t < 10; t += 1) { drum('cajon', t, 0.5); drum('slap', t + 0.5, t < 8 ? 0.35 : 0.55); }
[7.75, 7.875].forEach((t) => drum('wood', t, 0.8)); // A knock at the door.
run('harp', 8, 'D4 F#4 A4 D5 F#5 A5 D6', 0.05, 0.6, 1.5); drum('chimeTree', 7.95, 0.7); chord('violins', 8, 'B4 D5 F#5', 1.05, 0.35); chord('violins', 9, 'B4 D5 G5', 1.1, 0.4); run('violinsShort', 9.5, 'A4 B4 C#5 D5 E5 F#5 G5 A5', 0.0625, 0.5, 0.2);

// 10 to 13: the match. Same tune, now with a crowd.
const drive = (t, end, notes, vol = 0.5) => { for (let i = 0; t + i * 0.25 < end - 0.01; i++) notes.split(' ').forEach((n) => note(midi(n) < 55 ? 'cellosShort' : 'violasShort', t + i * 0.25, n, 0.3, vol * (i % 2 ? 0.72 : 1))); };
drive(10, 12, 'D3 A3 F#4'); drive(12, 13, 'C#3 A3 E4');
line('pizz', 10, TUNE[3], { vol: 0.8, every: 0.7 }); line('fluteShort', 10, TUNE[3], { vol: 0.6 }); line('trumpetShort', 10, TUNE[3], { vol: 0.34, up: -12 }); line('pizz', 12, 'C#6:1 A5:1 E5:1 A5:1', { vol: 0.75, every: 0.6 }); line('fluteShort', 12, 'C#6:1 A5:1 E5:1 A5:1', { vol: 0.5 });
[[10, 'D2'], [11, 'A1'], [12, 'C#2']].forEach(([t, n]) => note('bassPizz', t, n, 0.9, 0.85));
for (let t = 10; t < 13; t += 0.5) { drum((t * 2) % 2 ? 'claps' : 'cajon', t, 0.75); for (const d of [0, 0.25]) drum(d ? 'shakerUp' : 'shakerDown', t + d, d ? 0.6 : 0.8); }
drum('splash', 10, 0.5); note('timpani', 10, 'D3', 1.2, 0.5);

// 13 to 15.5: water. The drums stop and it drips.
drum('swell', 13, 0.3); chord('violas', 13, 'D4 F#4', 1.05, 0.4); chord('violas', 14, 'D4 G4', 1.05, 0.4); note('cellos', 13, 'B2', 1.05, 0.4); note('cellos', 14, 'G2', 1.05, 0.4); chord('violas', 15, 'C#4 E4', 0.6, 0.35); note('cellos', 15, 'A2', 0.6, 0.35);
[[13.5, 'F#5 B5 D6'], [14.25, 'G5 B5 E6'], [15, 'A5 C#6 E6']].forEach(([t, n]) => { chord('chimes', t + 0.05, n, 1.6, 0.6, { roll: 0.07 }); note('glock', t + 0.26, n.split(' ')[2], 1.4, 0.45); });
for (let i = 0; i < 10; i++) { note('marimba', 13 + i * 0.25, (i < 4 ? ['B3', 'F#4', 'D5', 'F#4'] : i < 8 ? ['G3', 'D4', 'B4', 'D4'] : ['A3', 'E4'])[i % 4], 0.6, 0.42); drum(i % 2 ? 'shakerUp' : 'shakerDown', 13 + i * 0.25, 0.4); }
note('bassPizz', 13, 'B1', 0.9, 0.6); note('bassPizz', 14, 'G1', 0.9, 0.6); note('bassPizz', 15, 'A1', 0.6, 0.6);

// 15.5 to 18: the candle. One piano in a dark room.
line('piano', 15.5, 'E5:2 F#5:3 D5:1 C#5:2 E5:2', { vol: 0.62, every: 1.8 }); chord('piano', 16, 'G2 D3 B3', 2, 0.45, { roll: 0.02 }); chord('piano', 17, 'A2 E3 C#4', 1.4, 0.42, { roll: 0.02 });
chord('violins', 16, 'B3 F#4', 1.1, 0.3); chord('violins', 17, 'C#4 G4', 1.05, 0.38); note('cellos', 16, 'G2', 1.1, 0.4); note('cellos', 17, 'A2', 1.05, 0.45); run('fluteShort', 17.5, 'A4 B4 C#5 D5 E5 F#5 G5 A5', 0.0625, 0.45, 0.2); drum('swell', 18, 0.35);

// 18 to 20: up it goes, round, and back.
oom(18, 'D2', 'A1', 'F#3 A3 D4', 0.75); line('pizz', 18, 'D5:1 F#5:1', { vol: 0.8, every: 0.6 }); drum('cajon', 18, 0.6); note('timpani', 18, 'D3', 1, 0.45);
run('flute', 18.5, 'A5 B5 C#6 D6 E6 F#6 E6 D6 C#6 B5 A5 F#5', 0.0667, 0.5, 0.09); run('harp', 18.5, 'D4 F#4 A4 D5 F#5 A5 D6 A5 F#5 D5 A4 F#4', 0.0667, 0.5, 1); run('violinsShort', 18.5, 'D5 E5 F#5 G5 A5 B5', 0.0667, 0.4, 0.15);
line('pizz', 19.25, 'A5:1 D6:1', { vol: 0.75, every: 0.5 }); chord('clarinetShort', 19.5, 'F#4 A4', 0.3, 0.5); drum('slap', 19.5, 0.5); for (let i = 0; i < 8; i++) drum(i % 2 ? 'shakerUp' : 'shakerDown', 18 + i * 0.25, 0.5);

// 20 to 22: late. A clock, a worried bassoon, and the chord turns.
for (let i = 0; i < 8; i++) drum('wood', 20 + i * 0.25, i % 2 ? 0.3 : 0.6, { take: 1 + (i % 2) });
chord('tremolo', 20, 'A#4 D5 G5', 1.05, 0.5); chord('tremolo', 21, 'A#4 E5 G5', 1, 0.62); line('bassoonShort', 20, 'G2:1 D3:1 A#2:1 D3:1 E2:1 A#2:1 G2:1 C#3:1', { vol: 0.75 }); note('bassPizz', 20, 'G1', 0.9, 0.6); note('bassPizz', 21, 'E2', 0.9, 0.6); line('clarinet', 20.5, 'D5:2 C#5:2 r:1 A#4:1', { vol: 0.5 });

// 22 to 24: cancelled. Everything stops but a cello.
drum('bigDrum', 22, 0.7); note('timpani', 22, 'B2', 1.6, 0.5); note('basses', 22, 'B1', 1.5, 0.5, { swell: -0.6 }); chord('piano', 22, 'B2 F#3 D4', 2, 0.5);
line('cellos', 22.25, 'D4:2 C#4:1 B3:2', { vol: 0.75, long: 1.12 }); note('cellos', 23.5 - 0.05, 'F#3', 0.5, 0.55); chord('violas', 22.25, 'B3 F#3', 1.3, 0.3);
// And then a breath in.
drum('swell', 24, 1); events.push({ who: 'snareRoll', at: 23, vol: 0.9, long: 0.98, swell: 1 }, { who: 'timpaniRoll', at: 22.9, pitch: midi('A2'), vol: 0.8, long: 1.08, swell: 1 });
run('violinsShort', 23.5, 'A4 B4 C#5 D5 E5 F#5 G5 A5', 0.0625, 0.75, 0.2); run('violasShort', 23.5, 'A3 B3 C#4 D4 E4 F#4 G4 A4', 0.0625, 0.7, 0.2); run('fluteShort', 23.5, 'A5 B5 C#6 D6 E6 F#6 G6 A6', 0.0625, 0.45, 0.2);

/** Two seconds of the whole band. */
const band = (t, end, { low, brass, strings, beat = 1, stabs = false }) => {
  for (let b = t, i = 0; b < end - 0.01; b += 0.5, i++) {
    drum('kick', b, 0.9 * beat); if (i % 2 === 0) drum('bigDrum', b, 0.42 * beat);
    if (Math.round(b * 2) % 2) { drum('claps', b, 0.85); drum('snare', b, 0.6); drum('claps', b + 0.012, 0.4); }
    for (const d of [0, 0.25]) { drum('hat', b + d, d ? 0.75 : 0.45); drum('tambourine', b + d, d ? 0.75 : 0.5); drum(d ? 'shakerUp' : 'shakerDown', b + d, 0.7); }
    note('bassPizz', b, low, 0.45, 0.9); note('sub', b, low, 0.42, 0.75); note('cellosShort', b, low.replace(/\d/, (n) => Number(n) + 1), 0.4, 0.8); note('bassPizz', b + 0.25, midi(low) + 12, 0.2, 0.5);
    if (stabs) { chord('tromboneShort', b, brass.split(' ').slice(0, 2).join(' '), 0.35, 0.85); chord('hornShort', b, brass.split(' ').slice(1).join(' '), 0.35, 0.75); chord('trumpetShort', b, brass.split(' ').slice(2).join(' '), 0.35, 0.6); }
  }
  drive(t, end, strings, 0.55); for (let b = t; b < end - 0.01; b += 0.5) strings.split(' ').forEach((n) => note('violasShort', b + 0.125, n, 0.15, 0.22));
};
// 24 to 28: one character a beat, and the tune at last with everyone on it.
drum('crash', 24, 1); note('timpani', 24, 'D3', 1.5, 0.9);
band(24, 26, { low: 'D2', brass: 'D3 A3 D4 F#4', strings: 'D3 A3 F#4', stabs: true }); band(26, 28, { low: 'C#2', brass: 'A2 A3 C#4 E4', strings: 'C#3 A3 E4', stabs: true });
const all = (t, text, vol = 1) => { line('violins', t, text, { vol: 0.8 * vol, long: 1.12 }); line('violinsShort', t, text, { vol: 0.6 * vol }); line('flute', t, text, { vol: 0.45 * vol, up: text.includes('6') ? 0 : 12 }); line('trumpet', t, text, { vol: 0.5 * vol, up: -12 }); line('horn', t, text, { vol: 0.62 * vol, up: -24 }); line('glock', t, text, { vol: 0.4 * vol, up: 12, every: 0.9 }); line('piano', t, text, { vol: 0.42 * vol, every: 0.8 }); };
all(24, TUNE[0]); all(26, 'A5:2 E5:1 C#5:1 E5:2 F#5:1 G5:1'); note('timpani', 26, 'A2', 1, 0.6); run('timpani', 27.5, 'A2 A2 A2 A2', 0.125, 0.6, 0.4);

// 28 to 34: the wall. The same band, but the tune opens out.
drum('crash', 28, 0.9); [30, 31, 32, 33].forEach((t, i) => { drum(i % 2 ? 'splash' : 'crash', t, 0.65); run('glock', t, ['B5 D6 G6 B6', 'D6 G6 B6 D7', 'E6 G6 B6 E7', 'C#6 E6 A6 C#7'][i], 0.0625, 0.5, 1.2); run('harp', t, ['G3 B3 D4 G4 B4 D5 G5', 'B3 D4 G4 B4 D5 G5 B5', 'E3 G3 B3 E4 G4 B4 E5', 'A3 C#4 E4 A4 C#5 E5 A5'][i], 0.035, 0.6, 1.2); });
[[28, 30, 'B1', 'B2 F#3 B3 D4', 'B2 F#3 D4'], [30, 32, 'G1', 'G2 D3 B3 D4', 'G2 D3 B3'], [32, 33, 'E2', 'E3 B3 E4 G4', 'E3 B3 G4'], [33, 34, 'A1', 'A2 E3 C#4 E4', 'A2 E3 C#4']].forEach(([a, b, low, brass, strings]) => {
  band(a, b, { low, brass, strings, beat: 0.9 }); const [t1, t2, ...rest] = brass.split(' ');
  chord('trombone', a, `${t1} ${t2}`, b - a + 0.05, 0.6); chord('horn', a, rest.join(' '), b - a + 0.05, 0.42); chord('violas', a, rest.join(' '), b - a + 0.1, 0.55); note('cellos', a, t1, b - a + 0.1, 0.65); note('basses', a, low, b - a + 0.05, 0.5); note('timpani', a, midi(low) % 12 === 9 ? 'A2' : midi(low) % 12 === 4 ? 'E3' : low.replace(/\d/, '2'), 1, 0.55);
});
all(28, 'F#5:3 E5:1 D5:2 F#5:2'); all(30, 'B5:4 A5:2 G5:2'); all(32, 'G5:2 B5:2 A5:2 C#6:2', 1.05);

// 34 to 38: the phone. The band drops out and leaves the last note hanging.
note('violins', 34, 'D6', 3.1, 0.6, { swell: -0.7 }); note('flute', 34, 'D6', 1.6, 0.35, { swell: -0.7 }); drum('bigDrum', 34, 0.7); drum('splash', 34, 0.45); note('sub', 34, 'G1', 1.6, 0.6);
chord('violas', 34, 'G3 D4 F#4', 2.1, 0.45); note('cellos', 34, 'G2', 2.1, 0.5); chord('violas', 36, 'F#3 D4 A4', 1.05, 0.42); note('cellos', 36, 'F#2', 1.05, 0.45); chord('violas', 37, 'G3 D4 E4', 1.05, 0.5); note('cellos', 37, 'E2', 1.05, 0.55);
line('chimes', 34.5, 'D5:1 F#5:1 A5:2 F#5:1 A5:1', { vol: 0.6, every: 1.6 }); line('pizz', 34.5, 'D5:1 F#5:1 A5:2 F#5:1 A5:1', { vol: 0.45, every: 0.7 }); [34, 35, 36, 37].forEach((t, i) => { note('bassPizz', t, ['G1', 'D2', 'F#1', 'E1'][i], 0.9, 0.7); run('harp', t, ['G3 D4 F#4 B4', 'B3 D4 G4 D5', 'F#3 A3 D4 A4', 'E3 G3 B3 E4'][i], 0.25, 0.5, 1.4); });
[['A5', 0], ['D6', 0.12]].forEach(([n, d]) => { note('chimes', 36 + d, n, 2, 0.95); note('glock', 36 + d, n, 1.6, 0.6); }); line('piano', 36.5, 'F#5:2 E5:2 G5:2', { vol: 0.5, every: 1.2 });
for (let t = 35; t < 38; t += 0.25) drum((t * 4) % 2 ? 'shakerUp' : 'shakerDown', t, 0.35 + (t - 35) * 0.12); [36, 36.5, 37, 37.5].forEach((t, i) => drum(i % 2 ? 'slap' : 'cajon', t, 0.4 + i * 0.06));

// 38 to 40: twenty-one landings, each a step higher, over a rising roll.
const SCALE = 'A3 B3 C#4 D4 E4 F#4 G4 A4 B4 C#5 D5 E5 F#5 G5 A5 B5 C#6 D6 E6 F#6 G6'.split(' ');
SCALE.forEach((n, i) => { const t = 38.5 + i * 0.0625, v = 0.45 + i * 0.022; note('marimba', t, n, 0.8, v); if (midi(n) <= 86) note('pizz', t, n, 0.5, v * 0.8); if (midi(n) >= 72) note('glock', t, midi(n), 1, v * 0.7); if (i % 2 === 0) note('harp', t, n, 1, v * 0.8); });
events.push({ who: 'timpaniRoll', at: 38, pitch: midi('A2'), vol: 1, long: 1.98, swell: 1 }, { who: 'snareRoll', at: 38.5, vol: 0.9, long: 1.48, swell: 1 }); drum('swell', 40, 1.1);
note('basses', 38, 'A1', 2, 0.6, { swell: 0.8 }); note('cellos', 38, 'A2', 2, 0.7, { swell: 0.8 }); chord('violas', 38, 'E4 G4', 2, 0.6, { swell: 0.8 }); chord('tremolo', 38, 'A4 C#5 E5', 2, 0.9, { swell: 0.8 }); chord('horn', 39, 'A3 E4', 1, 0.6, { swell: 0.7 });

// 40 to the end: the name, with everything.
[[40, 41, 'D2', 'D3 A3 D4 F#4', 'D3 A3 F#4'], [41, 41.5, 'G1', 'G2 D3 B3 D4', 'G2 D3 B3'], [41.5, 42, 'A1', 'A2 E3 C#4 E4', 'A2 E3 C#4']].forEach(([a, b, low, brass, strings], i) => {
  band(a, b, { low, brass, strings }); const [t1, t2, ...rest] = brass.split(' '); chord('trombone', a, `${t1} ${t2}`, b - a + 0.03, 0.75); chord('horn', a, rest.join(' '), b - a + 0.03, 0.5); chord('violas', a, rest.join(' '), b - a + 0.06, 0.6); note('cellos', a, t1, b - a + 0.06, 0.75); note('basses', a, low, b - a + 0.05, 0.6); if (!i) return; note('timpani', a, i === 1 ? 'G2' : 'A2', 0.6, 0.8);
});
drum('crash', 40, 1.1); note('timpani', 40, 'D3', 1.5, 1); run('harp', 40, 'D3 A3 D4 F#4 A4 D5 F#5 A5 D6', 0.03, 0.7, 1.6); drum('chimeTree', 40.05, 0.9);
all(40, 'F#5:2 A5:2 B5:2 C#6:2', 1.1); run('timpani', 41.75, 'A2 A2', 0.125, 0.7, 0.3);
drum('crash', 42, 1.1); drum('bigDrum', 42, 1); note('timpani', 42, 'D3', 1.3, 1); drum('kick', 42, 1); note('sub', 42, 'D2', 1, 0.8);
chord('trombone', 42, 'D2 A2 D3', 0.85, 0.8, { swell: -0.3 }); chord('horn', 42, 'A3 D4', 0.85, 0.65, { swell: -0.3 }); chord('trumpet', 42, 'F#4 A4 D5', 0.85, 0.5, { swell: -0.3 }); chord('violins', 42, 'A4 F#5 D6', 0.95, 0.75, { swell: -0.3 }); chord('violas', 42, 'D4 F#4', 0.95, 0.6, { swell: -0.3 }); chord('cellos', 42, 'D2 D3', 0.95, 0.7, { swell: -0.3 }); note('basses', 42, 'D2', 0.9, 0.7, { swell: -0.3 }); note('flute', 42, 'D6', 0.9, 0.5, { swell: -0.3 }); chord('piano', 42, 'D2 D3 A3 D4 F#4', 1.1, 0.6); run('glock', 42, 'D6 F#6 A6 D7', 0.05, 0.55, 1.1);

/* ---------- The players' desk ---------- */
const files = {};
const nearest = (list, up, pitch) => list.map((n) => [n, midi(n) + up]).sort((a, b) => Math.abs(a[1] - pitch) - Math.abs(b[1] - pitch))[0];
const turns = {};
for (const e of events) {
  e.turn = turns[`${e.who}${e.pitch ?? ''}`] = (turns[`${e.who}${e.pitch ?? ''}`] ?? -1) + 1;
  const p = PLAYERS[e.who], d = DRUMS[e.who];
  if (p) { const [n, pitch] = nearest(p[2].split(' '), 12 * (p[3].octave ?? 1), e.pitch); e.file = `${p[0]}/${p[1].replace('{n}', n).replace('{r}', 1 + (e.turn % 2))}.wav`; e.from = pitch; e.mix = p[3]; }
  else if (d) { e.file = `${d[0]}/${d[1].replace('{r}', e.take ?? 1 + (e.turn % d[2]))}.wav`; e.from = d[3].pitch; e.mix = d[3]; }
  if (e.file) files[e.file] = null;
}
const HERE = new URL('../film/orchestra/', import.meta.url).pathname;
const missing = Object.keys(files).filter((f) => !existsSync(HERE + f));
if (missing.length) console.log(`Fetching ${missing.length} recordings…`);
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let f; (f = missing.pop());) {
    const [lib, ...path] = f.split('/'), r = await fetch(`https://raw.githubusercontent.com/sgossner/${lib}/master/${path.map(encodeURIComponent).join('/')}`);
    if (!r.ok) throw new Error(`${r.status} for ${f}`);
    const data = Buffer.from(await r.arrayBuffer()); mkdirSync(dirname(HERE + f), { recursive: true }); writeFileSync(HERE + f, data);
  }
}));

/** Reads a recording, and finds where it starts to speak and how loud it gets. */
function listen(path) {
  const b = readFileSync(path); let ch = 2, sr = 44100, bytes = 2, data;
  for (let i = 12; i < b.length - 8;) { const id = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (id === 'fmt ') { ch = b.readUInt16LE(i + 10); sr = b.readUInt32LE(i + 12); bytes = b.readUInt16LE(i + 22) / 8; } if (id === 'data') { data = b.subarray(i + 8, i + 8 + n); break; } i += 8 + n + (n & 1); }
  const n = Math.floor(data.length / bytes / ch), c = [new Float32Array(n), new Float32Array(n)], full = 2 ** (bytes * 8 - 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) c[k][i] = data.readIntLE((i * ch + Math.min(k, ch - 1)) * bytes, bytes) / full;
  const h = Math.round(sr / 100), env = []; let peak = 0;
  for (let i = 0; i + h < n; i += h) { let e = 0; for (let j = 0; j < h; j++) { const v = c[0][i + j] + c[1][i + j]; e += v * v; peak = Math.max(peak, Math.abs(v) / 2); } env.push(Math.sqrt(e / h) / 2); }
  // Phones play in mono, where a very wide recording cancels itself out. Bring the sides in.
  for (let i = 0; i < n; i++) { const m = (c[0][i] + c[1][i]) / 2, w = (c[0][i] - c[1][i]) * 0.26; c[0][i] = m + w; c[1][i] = m - w; }
  const top = Math.max(...env); let first = 0; while (first < n && Math.abs(c[0][first] + c[1][first]) / 2 < peak * 0.05) first++;
  return { c, sr, n, top, peak, first: Math.max(0, first - Math.round(sr * 0.002)), full: env.findIndex((v) => v > top * 0.45) * h, crest: env.indexOf(top) * h };
}
for (const f of Object.keys(files)) files[f] = listen(HERE + f);

/* ---------- The recording ---------- */
const bus = () => [new Float32Array(N), new Float32Array(N)];
const band$ = bus(), drums = bus(), fx = bus(), hall = bus(), duck = new Float32Array(N).fill(1);
const HELD = new Set(['violins', 'violas', 'cellos', 'basses', 'tremolo', 'horn', 'trombone', 'trumpet', 'flute', 'clarinet', 'bassoon', 'timpaniRoll', 'snareRoll']);
const loud = {};
/** Adds a voice: `f(s)` gives its sample `s` seconds in. */
function add(to, at, long, vol, pan, send, f) {
  const from = Math.round(at * R), n = Math.min(Math.round(long * R), N - from), l = Math.cos((pan + 1) * Math.PI / 4) * 1.414, r = Math.sin((pan + 1) * Math.PI / 4) * 1.414;
  for (let i = Math.max(0, -from); i < n; i++) { const v = f(i / R, i) * vol * Math.min(1, (n - i) / 400); to[0][from + i] += v * l; to[1][from + i] += v * r; hall[0][from + i] += v * l * send; hall[1][from + i] += v * r * send; }
}
function play(e) {
  const s = files[e.file], { gain, pan = 0, send = 0.2 } = e.mix, held = HELD.has(e.who), swell = e.who === 'swell', isDrum = e.who in DRUMS && !held && e.who !== 'timpani';
  const rate = (e.pitch && e.from ? 2 ** ((e.pitch - e.from) / 12) : 1) * s.sr / R;
  // A section takes a moment to speak, so held notes are picked up once the sound is there.
  const skip = held ? Math.max(s.first, s.full - Math.round(s.sr * 0.03)) : s.first, late = swell ? -(s.crest - s.first) / rate / R : held ? -0.02 : 0;
  const at = e.at + late + (swell || e.at === 40 || e.at === 24 ? 0 : (rnd() - 0.5) * 0.009), from = Math.round(at * R), attack = held ? 0.045 * R : 24, release = (held ? 0.16 : 0.22) * R;
  const long = Math.min(e.long ? e.long * R + release : Infinity, (s.n - skip - 4) / rate), level = e.vol * gain * (isDrum || swell ? 1.05 / s.peak : 0.135 / s.top) * (1 + (rnd() - 0.5) * 0.08);
  const l = Math.min(1, 1 - pan) * level, r = Math.min(1, 1 + pan) * level, to = isDrum || swell ? drums : band$, steady = (e.long ?? 0) * R; let sum = 0;
  for (let i = Math.max(0, -from); i < long && from + i < N; i++) {
    const x = skip + i * rate, k = Math.floor(x), f = x - k; let v = Math.min(1, i / attack) * (e.long ? Math.min(1, Math.max(0, (steady + release - i) / release)) ** 1.5 : Math.min(1, (long - i) / 2000));
    if (swell && i > (s.crest - skip) / rate) v *= Math.exp(-(i - (s.crest - skip) / rate) / (0.4 * R));
    if (e.swell) { const p = Math.min(1, i / steady); v *= e.swell > 0 ? 1 - e.swell + e.swell * p * p : 1 + e.swell * p; }
    for (let q = 0; q < 2; q++) { const c = s.c[q], a = c[k - 1] ?? 0, b = c[k], d = c[k + 1], g = c[k + 2]; const y = (b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - g + f * (3 * (b - d) + g - a)))) * v * (q ? r : l); to[q][from + i] += y; hall[q][from + i] += y * send; if (!q) sum += y * y; }
  }
  loud[e.who] = (loud[e.who] ?? 0) + sum;
}
for (const e of events) {
  if (e.who === 'kick') { let p = 0; add(drums, e.at, 0.36, 0.72 * e.vol, 0, 0.02, (s) => { p += (47 + 150 * Math.exp(-s * 42)) / R; return Math.sin(TAU * p) * Math.exp(-s * 9) + noise() * 0.25 * Math.exp(-s * 300); }); const from = Math.round(e.at * R); for (let i = 0; i < 0.22 * R && from + i < N; i++) duck[from + i] = Math.min(duck[from + i], 1 - 0.32 * e.vol * Math.exp(-i / R * 15)); }
  else if (e.who === 'sub') { const f = 440 * 2 ** ((e.pitch - 69) / 12); add(band$, e.at, e.long + 0.05, 0.16 * e.vol, 0, 0, (s) => Math.tanh(1.4 * Math.sin(TAU * f * s) + 0.3 * Math.sin(TAU * f * 2 * s)) * Math.min(1, s * 120) * Math.min(1, (e.long + 0.05 - s) * 25)); }
  else play(e);
}

/* ---------- What you see, heard quietly under the music and in its key ---------- */
/** Air moving past. `from` and `to` are how bright it is. */
const whoosh = (at, long, vol, from, to, pan = 0) => { let a = 0, b = 0; add(fx, at, long, vol, pan, 0.3, (s) => { const x = s / long, c = from + (to - from) * x; a += (noise() - a) * c; b += (a - b) * c * 0.25; return (a - b) * Math.sin(Math.PI * x) ** 2; }); };
const blip = (at, from, to, long, vol, pan = 0) => { let p = 0; add(fx, at, long, vol, pan, 0.25, (s) => { const x = s / long; p += (from + (to - from) * x) / R; return Math.sin(TAU * p) * Math.sin(Math.PI * Math.min(1, x * 1.02)) ** 0.7; }); };
const boom = (at, vol) => { let p = 0; add(fx, at, 1.3, vol, 0, 0.12, (s) => { p += (36 + 70 * Math.exp(-s * 16)) / R; return Math.tanh(1.5 * Math.sin(TAU * p)) * Math.exp(-s * 3.4) * Math.min(1, s * 400); }); };
whoosh(2.3, 0.75, 0.3, 0.05, 0.5); boom(3, 0.42); boom(24, 0.4); boom(28, 0.26); boom(40, 0.44); boom(22, 0.3);
[[9.85, 0], [12.85, 0], [15.35, 0], [17.85, -0.3], [33.85, 0]].forEach(([t, p]) => whoosh(t, 0.5, 0.24, 0.12, 0.45, p));
blip(10.86, 300, 520, 0.08, 0.09); whoosh(11.48, 0.3, 0.3, 0.45, 0.1, 0.4); [[11.7, 0.13, 0.4], [11.88, 0.08, 0.6], [12.1, 0.09, 0.4]].forEach(([t, v, p]) => blip(t, 190, 95, 0.12, v * 1.8, p));
[13.54, 15.04].forEach((t, k) => { for (let g = 0; g < 4; g++) blip(t + 0.04 + g * 0.07, 260 + g * 55 + k * 50, 480 + g * 80 + k * 50, 0.055, 0.055, -0.4); });
{ let was = 0; add(fx, 16.5, 0.8, 0.11, 0, 0.3, (s) => { const n = noise(), h = n - was; was = n; return h * Math.min(1, s * 14) * Math.exp(-s * 5); }); }
whoosh(18.5, 0.85, 0.32, 0.06, 0.5, -0.3); [24, 24.5, 25, 25.5, 26, 26.5, 27, 27.5].forEach((t, i) => whoosh(t - 0.09, 0.22, 0.2, 0.2, 0.5, i % 2 ? 0.5 : -0.5)); [30, 31, 32, 33].forEach((t, k) => whoosh(t - 0.12, 0.6, 0.26, 0.12, 0.5, k % 2 ? 0.4 : -0.4)); whoosh(37.6, 0.5, 0.3, 0.5, 0.08);
// A flick for each card as it's dealt.
for (let i = 0; i < 21; i++) whoosh(28.42 + i * 0.052, 0.09, 0.16, 0.55, 0.25, 0.5 - (i % 3) * 0.5);

/** Multiplies in the frequency domain: every sound, ringing in the hall. */
function fft(re, im, back) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, a = (back ? TAU : -TAU) / len, c = new Float64Array(h), s = new Float64Array(h); for (let k = 0; k < h; k++) { c[k] = Math.cos(a * k); s[k] = Math.sin(a * k); } for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * c[k] - im[q] * s[k], y = re[q] * s[k] + im[q] * c[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
}
const size = 2 ** 22, room = bus();
for (const side of [0, 1]) {
  // The hall itself: early echoes off the walls, then two seconds of tail that darkens as it fades.
  const ir = new Float64Array(size), im = new Float64Array(size), re = new Float64Array(size), im2 = new Float64Array(size); let low = 0, energy = 0;
  for (let i = 0; i < 2.3 * R; i++) { const s = i / R; low += (noise() - low) * (0.62 * Math.exp(-s * 1.5) + 0.06); ir[Math.round(0.022 * R) + i] = low * Math.exp(-s * 3.1) * Math.min(1, s * 60); }
  [[0.011, 0.5], [0.017, -0.35], [0.023, 0.3], [0.031, -0.26], [0.041, 0.2]].forEach(([s, v], k) => { ir[Math.round((s + side * 0.0017 * (k + 1)) * R)] += v; });
  for (const v of ir) energy += v * v; const g = 0.85 / Math.sqrt(energy);
  for (let i = 0; i < N; i++) re[i] = hall[side][i] * 0.8 + hall[1 - side][i] * 0.2; fft(re, im2); fft(ir, im);
  for (let i = 0; i < size; i++) { const x = re[i] * ir[i] - im2[i] * im[i]; im2[i] = re[i] * im[i] + im2[i] * ir[i]; re[i] = x; } fft(re, im2, true);
  let a = 0; for (let i = 0; i < N; i++) { const v = re[i] / size * g; a += (v - a) * 0.022; room[side][i] = v - a; } // No rumble in the hall.
}

/* ---------- The mix ---------- */
/** The fader, in decibels: small rooms are quiet, so the big ones feel big. */
const FADER = [[0, 2], [2.9, 0], [3, 0], [3.6, -1.5], [8, -1], [10, 0], [13, -2], [15.4, -2.5], [16, -3], [18, -0.5], [20, -1.5], [22, -1.5], [23.2, -4], [23.98, -1], [24, 0], [28, 0.5], [33.9, 0.5], [34.6, -3], [37, -2], [38, -4], [39.95, -0.5], [40, 0.7], [LENGTH, 0.7]];
const fader = (t) => { const i = Math.max(0, FADER.findLastIndex(([at]) => at <= t)), [a, x] = FADER[i], [b, y] = FADER[i + 1] ?? [a + 1, x]; return 10 ** ((x + (y - x) * Math.min(1, (t - a) / (b - a))) / 20); };
const mix = bus(); let env = 0;
for (const q of [0, 1]) { let lp = 0, top = 0; for (let i = 0; i < N; i++) { const v = (band$[q][i] + room[q][i]) * duck[i] + drums[q][i] + fx[q][i]; lp += (v - lp) * 0.0036; top += (v - top) * 0.4; mix[q][i] = (v - lp + (v - top) * 0.55) * fader(i / R); } }
// Gentle glue, then a limiter that sees peaks coming.
for (let i = 0; i < N; i++) { const p = (mix[0][i] ** 2 + mix[1][i] ** 2) / 2; env += (p - env) * (p > env ? 0.0009 : 0.00012); const db = 10 * Math.log10(env + 1e-9), g = 10 ** (-Math.max(0, db + 15) * 0.28 / 20) * 1.35; mix[0][i] *= g; mix[1][i] *= g; }
const ahead = 240, cap = 0.89; let hold = 1; const limit = new Float32Array(N);
for (let i = N - 1; i >= 0; i--) { const pk = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i]), 1e-9), need = Math.min(1, cap / pk); hold = Math.min(need, hold + (1 - hold) / ahead * 3); limit[i] = hold; }
let g = 1; const skip = Math.round(START * R), len = N - skip, out = Buffer.alloc(44 + len * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + len * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(len * 4, 40);
for (let i = 0; i < N; i++) { g = Math.min(limit[i], g + (1 - g) * 0.0002); if (i < skip) continue; const edge = Math.min(1, (i - skip) / 1500, (N - i) / (0.5 * R)); for (const q of [0, 1]) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[q][i] * g)) * edge * 32767), 44 + ((i - skip) * 2 + q) * 2); }
const to = process.argv[2] ?? 'film/sound.wav'; mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, out);
if (process.argv.includes('--levels')) console.log(Object.entries(loud).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(10 * Math.log10(v / N)).toFixed(1)}`).join('  '));
console.log(to);
