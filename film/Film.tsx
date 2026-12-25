import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import { Fragment, memo, useEffect, useState, type CSSProperties } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FONTS } from '../app/controls';
import { KITS, sample } from '../app/samples';
import { FIELDS, TracklingsCard, TracklingsTheme, type KitId, type KitStates, type Mood, type Status } from '../src';
import { Character } from '../src/character/Character';
import { mix } from '../src/core/palette';
import './film.css';

/**
 * The launch film, played by the real cards. Open /?film to watch it, or run `npm run film` to render it.
 * Everything here is a function of `t`, in seconds. The music runs at 120 beats a minute from 0, so every cut sits on a half second.
 * Playback starts at START, with the words already up: nobody waits for a fade in a feed.
 */
const START = 1.2, LENGTH = 43.2;
/** Where one renderer can hand over to the next without the join showing. */
const CUTS = [START, 13, 24, 34];

type Cue = [at: number, p: number, status?: Status];
/** A finger stroke. `x` and `y` are in the card's own size, from the middle of the character, or from the middle of the card's left edge. */
type Stroke = { from: number; to: number; on?: 'character' | 'card'; path: [at: number, x: number, y: number][] };
/** How close the camera is. At 1 the card is as big as it can be with all of it in the frame, so nothing goes past 1. */
type Key = [at: number, zoom: number];
type Shot = { kit: KitId; from: number; to: number; cues: Cue[]; cam: Key[]; fingers?: Stroke[]; /** How this room replaces the last one. */ wipe: 'none' | 'iris' | 'rise' | 'swipe' };

const SHOTS: Shot[] = [
  { kit: 'food', from: 4, to: 10, wipe: 'none', cues: [[0, 0], [5, 0.25], [6, 0.5], [7, 0.75], [8, 1]], cam: [[4, 0.88], [7.9, 0.95], [8.4, 1], [9.9, 0.97]] },
  { kit: 'match', from: 10, to: 13, wipe: 'iris', cues: [[0, 0.7]], cam: [[10, 0.9], [10.6, 0.96], [12.9, 1]],
    fingers: [{ from: 10.7, to: 11.52, path: [[10.7, 0, 0], [10.92, 0, 0], [11.2, -62, -30], [11.34, -68, -24], [11.52, -30, -26]] }] },
  { kit: 'water', from: 13, to: 15.5, wipe: 'rise', cues: [[0, 0.3]], cam: [[13, 0.9], [13.45, 0.96], [15.5, 1]],
    fingers: [{ on: 'card', from: 13.5, to: 13.58, path: [[13.5, 50, -82]] }, { on: 'card', from: 15, to: 15.08, path: [[15, 52, -80]] }] },
  { kit: 'focus', from: 15.5, to: 18, wipe: 'iris', cues: [[0, 0.35]], cam: [[15.5, 0.9], [15.85, 0.96], [16.8, 0.96], [17.9, 1]],
    // The camera holds still while the flame is held, or the finger would slide off it.
    fingers: [{ from: 15.9, to: 16.8, path: [[15.9, 0, -56]] }] },
  { kit: 'flight', from: 18, to: 24, wipe: 'swipe', cues: [[0, 0.5], [20, 0.5, 'late'], [22, 0.5, 'cancelled']], cam: [[18, 0.94], [19.4, 0.97], [19.95, 0.92], [21.9, 0.94], [23.9, 1]],
    fingers: [{ from: 18.5, to: 18.58, path: [[18.5, 0, 0]] }] },
];

const LINES: [from: number, to: number, text: string][] = [
  [0.4, 2.98, 'This is a progress bar.'],
  [3.1, 4.9, 'This is a Trackling.'],
  [5, 7.8, 'It carries your order.'],
  [8, 9.95, 'All the way to the door.'],
  [10.25, 12.95, 'Pick it up. Throw it.'],
  [13.35, 15.45, 'Tap to pour.'],
  [15.78, 17.95, 'Pinch out the flame.'],
  [18.35, 19.75, 'Loop the loop.'],
  [20, 21.75, 'Late? It worries.'],
  [22.1, 23.95, 'Cancelled?|It takes it hard.'],
  [28.25, 29.8, '21 of them.'],
  [30, 33.75, 'In your colours.'],
  [34.25, 37.7, 'Even when the app is closed.'],
];
/** One beat each, with the whole band playing. */
const ROLL: [KitId, string][] = [['parcel', 'Parcels'], ['ride', 'Rides'], ['medicine', 'Pills'], ['parking', 'Parking'], ['workout', 'Workouts'], ['transit', 'Buses'], ['cooking', 'Dinner'], ['transfer', 'Money']];
const ROLLING = [24, 28] as const, WALL = [28, 34] as const, /** When the next room has covered the wall. */ COVERED = 34.45, PHONE = [34, 38] as const, END = 38, NAME = 40;
const REPAINTS: [number, string | null][] = [[0, null], [30, '#0A5CFF'], [31, '#FF4B33'], [32, '#FFCB2E'], [33, null]];
/** The world is drawn this much past the frame on every side, so a shake never shows its edge. */
const BLEED = 12;
const DARK = '#08090B', PALE = '#F6F7F9';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const during = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const out = (x: number) => 1 - (1 - x) ** 4;
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** Goes past the end and settles. */
const over = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
/** A landing: squashes, then rings out. */
const ring = (s: number, f = 17, fade = 7) => (s < 0 ? 0 : Math.exp(-s * fade) * Math.cos(s * f));
const last = <T extends [number, ...unknown[]]>(list: readonly T[], t: number) => list.filter(([at]) => at <= t).at(-1)!;
const chance = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const $ = (id: string) => document.getElementById(id);
const place = (id: string, transform: string, opacity = 1, extra: Partial<CSSStyleDeclaration> = {}) => { const el = $(id); if (el) Object.assign(el.style, { transform, opacity: String(opacity), ...extra }); };

/** The wall behind a card: its own hue, lighter, or a shade up when the card is dark. */
const roomOf = (kit: KitId) => { const f = FIELDS[kit]; return f.face ? f.soft : mix(f.field, f.prop, 0.66); };
const GREY = '#E1E0E4';
/** The colour of the words at any moment. */
const inkAt = (t: number) => {
  if (t < 3 || t >= END || (t >= WALL[0] && t < WALL[1])) return PALE;
  if (t < 4) return FIELDS.food.ink;
  if (t >= PHONE[0]) return FIELDS.ride.ink;
  const on = SHOTS.find((s) => t >= s.from && t < s.to);
  return on ? (on.kit === 'flight' && t >= 22 ? '#29272E' : FIELDS[on.kit].ink) : PALE;
};

/** How big each card is drawn, so the finger's strokes can match. */
const sizes = new Map<KitId, number>();

function shoot(s: Shot, t: number, W: number, H: number) {
  const room = $(`room-${s.kit}`), card = $(`shot-${s.kit}`);
  if (!room || !card) return;
  const wide = W > H, w0 = card.offsetWidth, h0 = card.offsetHeight || 250, i = s.cam.findLastIndex(([at]) => at <= t), a = s.cam[Math.max(0, i)]!, b = s.cam[i + 1] ?? a;
  const zoom = a[1] + (b[1] - a[1]) * (a === b ? 0 : inOut(during(t, a[0], b[0])));
  // The whole card, always, between the words and the bottom.
  const top = wide ? 112 : 204, foot = 26, fit = Math.min((W - 40) / w0, (H - top - foot) / h0);
  // The first card grows behind the bowl, which is still in the air.
  const opens = s.wipe === 'none', enter = opens ? during(t, s.from - 0.42, s.from) : during(t, s.from, s.from + 0.5);
  // Each new status gives it a nudge.
  const nudge = s.cues.reduce((sum, [at]) => sum + (at > s.from && t >= at ? Math.sin((t - at) * 15) * Math.exp((at - t) * 6) : 0), 0);
  const k = fit * zoom * (opens ? 0.4 + 0.6 * out(enter) : 0.86 + 0.14 * out(enter)) * (1 - 0.022 * Math.abs(nudge));
  const turn = (1 - out(enter)) * (opens ? 0.12 : -0.05) + Math.sin((t - s.from) * 0.9) * 0.005 + nudge * 0.008;
  sizes.set(s.kit, k);
  if (opens && t < s.from + 0.6) { const el = card.querySelector<HTMLElement>('[data-testid="tracklings-character"]'); if (el) el.style.opacity = t < s.from ? '0' : '1'; }
  card.style.opacity = opens ? String(clamp(enter * 5)) : '1';
  card.style.transform = `translate(${BLEED + (W - w0) / 2}px, ${BLEED + (top + H - foot - h0) / 2}px) rotate(${turn}rad) scale(${k})`;
  card.style.boxShadow = `0 ${26 / k}px ${60 / k}px ${-14 / k}px ${FIELDS[s.kit].face ? 'rgb(0 0 0 / 0.55)' : `${FIELDS[s.kit].ink}66`}`;

  room.style.visibility = t >= (s.wipe === 'none' ? s.from - 0.5 : s.from) && t < s.to + 0.6 ? 'visible' : 'hidden';
  const w = during(t, s.from, s.from + 0.55), r = inOut(w) * Math.hypot(W, H) * 0.62;
  room.style.clipPath = w >= 1 || s.wipe === 'none' ? 'none'
    : s.wipe === 'iris' ? `circle(${r}px at 50% 58%)`
    : s.wipe === 'swipe' ? `polygon(0 0, ${inOut(w) * 130}% 0, ${inOut(w) * 130 - 30}% 100%, 0 100%)`
    : `polygon(0 100%, ${Array.from({ length: 25 }, (_, n) => `${n / 24 * 100}% ${100 - inOut(w) * 112 + Math.sin(n / 24 * 9 + t * 16) * 4 * (1 - w)}%`).join(', ')}, 100% 100%)`;
}

/** Bright scraps, thrown from the big moments. Each one's flight can be worked out from the time alone. */
function scraps(t: number, W: number, H: number) {
  const c = $('scraps') as HTMLCanvasElement | null, g = c?.getContext('2d');
  if (!c || !g) return;
  if (c.width !== W * 2) { c.width = W * 2; c.height = H * 2; }
  g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
  const throwAll = (at: number, n: number, x: number, y: number, speed: number, colors: string[]) => {
    const s = t - at; if (s < 0 || s > 3) return;
    for (let i = 0; i < n; i++) {
      const r = (q: number) => chance(i * 7.3 + q + at), dir = -Math.PI / 2 + (r(1) - 0.5) * 2.9, v = speed * (0.35 + r(2) * 0.9), drag = (1 - Math.exp(-s * 2.2)) / 2.2;
      g.save(); g.translate(x + Math.cos(dir) * v * drag + Math.sin(s * 5 + i) * 6 * s, y + Math.sin(dir) * v * drag + 330 * s * s);
      g.rotate(r(3) * 6 + s * (r(4) - 0.5) * 16); g.scale(1, Math.cos(s * (6 + r(5) * 9))); g.globalAlpha = 1 - during(s, 1.9, 2.8); g.fillStyle = colors[i % colors.length]!;
      const q = 5 + r(6) * 7; g.beginPath(); g.roundRect(-q, -q * 0.55, q * 2, q * 1.1, i % 3 ? 2 : q * 0.55); g.fill(); g.restore();
    }
  };
  const wide = W > H;
  throwAll(3, 26, W / 2, H * 0.66, 900, ['#FFE1C2', '#3B0D02', '#FFFFFF', '#E9623E']);
  throwAll(NAME, 90, W * 0.18, H * (wide ? 0.95 : 0.9), 1500, KITS.map(([k]) => FIELDS[k].field));
  throwAll(NAME + 0.01, 90, W * 0.82, H * (wide ? 0.95 : 0.9), 1500, KITS.map(([k]) => FIELDS[k].field));
}

/** Moves the camera, lights and words. The cards move themselves. */
function draw(t: number) {
  const W = window.innerWidth, H = window.innerHeight, wide = W > H;
  // Opening: a bar, then something better falls on it, and the colour comes on.
  const hit = t - 3, fall = during(t, 2.52, 3), snap = Math.max(0, hit), drop = snap * snap * 900;
  place('bar', `translateY(${ring(hit, 40, 14) * 4}px) scale(${1 + during(t, 0.4, 2.9) * 0.12})`, 1 - during(t, 3.4, 3.8));
  place('barA', `translate(${-snap * 190}px, ${drop - snap * 220}px) rotate(${-snap * 120}deg)`);
  place('barB', `translate(${snap * 210}px, ${drop - snap * 250}px) rotate(${snap * 150}deg)`);
  const grown = $('barFill'); if (grown) grown.style.width = `${38 + Math.floor(t / 0.5) * 2}%`;
  const squash = hit < 0 ? 0.1 : -ring(hit) * 0.38;
  const flood = $('flood'); if (flood) { flood.style.visibility = hit > 0 && t < 4.1 ? 'visible' : 'hidden'; flood.style.clipPath = `circle(${out(during(t, 3, 3.6)) * Math.hypot(W, H)}px at 50% ${wide ? 74 : 70}%)`; }

  for (const s of SHOTS) shoot(s, t, W, H);
  // It lands, then hops into its own card.
  const hero = $('hero'), seat = $('room-food')?.querySelector('[data-testid="tracklings-character"]')?.getBoundingClientRect(), home = hero?.parentElement?.getBoundingClientRect();
  const hop = seat && home ? during(t, 3.5, 4) : 0, go = inOut(hop), size = seat && hop ? 1 + (seat.width / 270 - 1) * go : 1;
  const dx = seat && hop ? (seat.x + seat.width / 2 - W / 2) * go : 0, dy = seat && hop && hero ? (seat.y + seat.height / 2 - (hero.offsetTop - BLEED + hero.offsetHeight * (0.92 - 0.42 * size))) * go - Math.sin(hop * Math.PI) * 120 : 0;
  const crouch = Math.sin(during(t, 3.36, 3.54) * Math.PI) * 0.16;
  place('hero', `translate(${dx}px, ${dy + (hit < 0 ? -760 * (1 - fall * fall) : 0)}px) rotate(${Math.sin(hop * Math.PI) * -14}deg) scale(${(1 - squash * 0.8 + crouch) * size}, ${(1 + squash - crouch) * size})`, t > 2.4 && t < 4 ? 1 : 0);
  const flight = $('room-flight'); if (flight) flight.style.background = mix(roomOf('flight'), GREY, during(t, 22, 22.4));

  // A beat each: a new room, a face the size of the screen, one word.
  const n = Math.floor((t - ROLLING[0]) * 2);
  ROLL.forEach(([kit], i) => {
    const on = i === n && t < ROLLING[1], s = t - ROLLING[0] - i / 2, el = $(`roll-${kit}`); if (!el) return;
    el.style.visibility = on ? 'visible' : 'hidden';
    const e = over(during(s, -0.05, 0.2)), q = ring(s - 0.06, 22, 9) * 0.1 * (s > 0.06 ? 1 : 0), way = [[0, -1], [-1, 0], [0, 1], [1, 0]][i % 4]!;
    place(`face-${kit}`, `translate(${way[0]! * (1 - e) * 250}px, ${way[1]! * (1 - e) * 250}px) rotate(${way[0]! * (1 - e) * -30 + (i % 2 ? 4 : -4)}deg) scale(${(1 + q) * (1 + s * 0.12)}, ${(1 - q) * (1 + s * 0.12)})`);
    place(`word-${kit}`, `translateY(${(1 - out(during(s, -0.05, 0.18))) * 90}px)`);
  });

  // The whole deck at once, then every card is dealt to its own place. All 21 stay in the frame.
  const wall = $('wall'), beat = REPAINTS.reduce((sum, [at]) => sum + (at && t >= at ? Math.exp((at - t) * 7) : 0), t >= WALL[0] ? Math.exp((WALL[0] - t) * 7) : 0);
  if (wall) {
    const top = wide ? 104 : 142, foot = 30, w0 = wall.offsetWidth, h0 = wall.offsetHeight, k = Math.min((W - 44) / w0, (H - top - foot) / h0) * (0.95 + 0.05 * during(t, ...WALL));
    wall.style.visibility = t >= WALL[0] && t < COVERED ? 'visible' : 'hidden';
    wall.style.transform = `translate(${BLEED + (W - w0) / 2}px, ${BLEED + (top + H - foot - h0) / 2}px) rotate(${Math.sin((t - 31) * 0.7) * 0.012}rad) scale(${k})`;
    KITS.forEach(([kit], i) => {
      const el = $(`tile-${kit}`); if (!el) return;
      const from = 28.3 + (KITS.length - 1 - i) * 0.052, go = inOut(during(t, from, from + 0.46)), held = 1 - go, big = (wide ? 460 : 400) / (el.offsetWidth * k);
      const paint = REPAINTS.reduce((sum, [at]) => { const s = t - at - i * 0.022; return sum + (at && s > 0 ? Math.exp(-s * 9) : 0); }, 0);
      const pop = over(during(t, WALL[0] - 0.05, WALL[0] + 0.25));
      el.style.transform = `translate(${(w0 / 2 - el.offsetLeft - el.offsetWidth / 2) * held}px, ${(h0 / 2 - el.offsetTop - el.offsetHeight / 2) * held}px) rotate(${(chance(i + 3) - 0.5) * 0.2 * held + Math.sin(go * Math.PI) * 0.25 * (i % 2 ? 1 : -1)}rad) scale(${(1 + (big * pop - 1) * held) * (1 + paint * 0.07)})`;
      el.style.zIndex = String(go > 0 && go < 1 ? 50 : i);
      // In the deck only the top few cast a shadow, or 21 of them add up to black.
      el.style.boxShadow = `0 16px 50px -10px rgb(0 0 0 / ${i > KITS.length - 3 ? 0.4 : 0.4 * go})`;
    });
  }

  const p = out(during(t, 34, 34.7)), gone = inOut(during(t, 37.6, 38));
  const taxi = $('taxi'); if (taxi) { taxi.style.visibility = t >= PHONE[0] && t < END + 0.5 ? 'visible' : 'hidden'; const shut = inOut(during(t, 37.75, 38.15)); taxi.style.clipPath = shut ? `circle(${(1 - shut) * Math.hypot(W, H) * 0.6}px at 50% 55%)` : `polygon(0 ${100 - out(during(t, 34, 34.4)) * 100}%, 100% ${100 - out(during(t, 34, 34.4)) * 118}%, 100% 100%, 0 100%)`; }
  place('phone', `perspective(1400px) translateY(${(1 - p) * 700 + gone * 60}px) rotateX(${(1 - p) * 34 + 4}deg) rotateY(${-15 + during(t, 34, 38) * 24}deg) scale(${1 + during(t, 34.5, 38) * 0.07 - gone * 0.3})`, t >= PHONE[0] ? 1 : 0);

  // Everyone lands on their own note, then jumps for the name.
  KITS.forEach(([kit], i) => {
    const land = 38.5 + ((i * 8) % 21) * 0.0625, at = land - 0.4, s = t - land;
    const f = during(t, at, land), cheer = [NAME, 41, 42].reduce((a, c, n) => a + Math.max(0, Math.sin(clamp((t - c - (n ? (i % 7) * 0.04 : 0)) / 0.46) * Math.PI)) * (n ? 14 : 40), 0);
    const q = s < 0 ? 0.08 : -ring(s, 19, 8) * 0.26 - ring(t - NAME - 0.46, 19, 8) * 0.16;
    place(`end-${kit}`, `translateY(${s < 0 ? -720 * (1 - f * f) : -cheer}px) scale(${1 - q * 0.7}, ${1 + q})`, t >= at ? 1 : 0);
  });
  $('sign')?.querySelectorAll<HTMLElement>('i').forEach((el, i) => { const s = during(t, NAME - 0.06 + i * 0.018, NAME + 0.3 + i * 0.018); el.style.transform = `translateY(${(1 - over(s)) * 130}px) rotate(${(1 - over(s)) * (i % 2 ? 24 : -24)}deg)`; el.style.opacity = String(clamp(s * 5)); });
  place('where', `translateY(${(1 - out(during(t, 40.5, 41))) * 18}px)`, during(t, 40.5, 40.8));

  LINES.forEach(([from, to], i) => {
    const el = $(`line-${i}`); if (!el) return;
    el.style.visibility = t >= from && t < to ? 'visible' : 'hidden';
    el.style.color = inkAt(from + 0.05);
    const off = during(t, to - 0.14, to);
    [...el.querySelectorAll('span')].forEach((word, k) => { const r = out(during(t, from + k * 0.06, from + k * 0.06 + 0.45)); Object.assign((word.firstChild as HTMLElement).style, { transform: `translateY(${(1 - r) * 108}%) rotate(${(1 - r) * 7}deg)`, opacity: String(1 - off) }); });
  });

  // In the dark, the light takes the colour of whoever is on.
  const tint = t < 3 ? '#8a8d96' : t < COVERED ? last(REPAINTS, t)[1] ?? '#87A5FF' : '#FFCB2E';
  const night = $('night'); if (night) night.style.background = t >= WALL[0] && t < COVERED ? mix(DARK, tint, 0.3) : DARK;
  const glow = $('glow'); if (glow) { glow.style.background = tint; glow.style.opacity = String(t < 3 ? 0.13 * during(t, 0, 1) + 0.1 * during(t, 2, 3) : t < COVERED ? 0.7 + beat * 0.3 : 0.34 * during(t, 38, 39.9) + 0.6 * Math.max(0, 1 - Math.abs(t - NAME) * 0.8) * (t > NAME ? 1 : 0) + 0.12); }
  scraps(t, W, H);
  // The big hits are felt.
  const shake = ring(t - 3, 58, 9) * (t < 4 ? 9 : 0) + ring(t - 24, 58, 9) * (t < 25 ? 6 : 0) + ring(t - NAME, 58, 9) * (t < 41 ? 7 : 0);
  place('world', `translate(${shake * 0.6}px, ${shake}px)`);
  const grain = $('grain'); if (grain) grain.style.backgroundPosition = `${(t * 6037) % 240}px ${(t * 4391) % 240}px`;
}

/** Where the finger is, in window coordinates. */
function finger(t: number): { x: number; y: number; down: boolean; near: number } | null {
  const shot = SHOTS.find((s) => t >= s.from && t < s.to);
  const f = shot?.fingers?.find((s) => t >= s.from - 0.34 && t < s.to + 0.3);
  if (!shot || !f) return null;
  const key = `${shot.kit}-${f.from}`;
  let o = homes.get(key);
  if (!o || t < f.from) {
    const card = $(`shot-${shot.kit}`), r = (f.on === 'card' ? card : card?.querySelector('[data-testid="tracklings-character"]'))?.getBoundingClientRect();
    if (!r) return null;
    o = [f.on === 'card' ? r.x : r.x + r.width / 2, r.y + r.height / 2]; homes.set(key, o);
  }
  const k = Math.max(0, f.path.findLastIndex(([at]) => at <= t)), a = f.path[k]!, b = f.path[k + 1] ?? a;
  const m = b === a ? 0 : during(t, a[0], b[0]), e = m * m * (3 - 2 * m);
  const k0 = sizes.get(shot.kit) ?? 1;
  return { x: o[0] + (a[1] + (b[1] - a[1]) * e) * k0, y: o[1] + (a[2] + (b[2] - a[2]) * e) * k0, down: t >= f.from && t <= f.to, near: Math.min(during(t, f.from - 0.34, f.from), 1 - during(t, f.to, f.to + 0.3)) };
}
const homes = new Map<string, [number, number]>();

function Card({ kit, cues, t }: { kit: KitId; cues: Cue[]; t: number }) {
  const [, p, status = 'live'] = last(cues, t);
  const [state, setState] = useState<KitStates[KitId]>(() => sample(kit, p));
  useEffect(() => setState({ ...sample(kit, p), status } as KitStates[KitId]), [kit, p, status]);
  return (
    <TracklingsCard kit={kit} state={state as never}
      onLog={(n) => setState((s) => ('ml' in s ? { ...s, ml: Math.min(s.goalMl, s.ml + n * 2) } : s))}
      onPause={(stop) => setState((s) => ({ ...s, status: stop ? 'paused' : 'live' }))} />
  );
}
const Tile = memo(function Tile({ kit, i, t }: { kit: KitId; i: number; t: number }) {
  const [, color] = last(REPAINTS, t - i * 0.022);
  return <div id={`tile-${kit}`} className="tile"><TracklingsCard kit={kit} state={sample(kit, t > 28.8 + i * 0.03 ? 0.72 : 0.3) as never} colors={color ? { field: color } : undefined} /></div>;
}, (a, b) => a.t === b.t || (last(REPAINTS, a.t - a.i * 0.022) === last(REPAINTS, b.t - b.i * 0.022) && a.t > 28.8 + a.i * 0.03 === b.t > 28.8 + b.i * 0.03));

declare global { interface Window { film?: { length: number; cuts: number[]; draw: (t: number) => void; finger: typeof finger; clip: (t: number) => number } } }

export default function Film() {
  const [ready] = useFonts({ Gabarito_400Regular, Gabarito_700Bold });
  // The cast is told the time in tenths. Only the camera needs every frame.
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const at = (now: number) => {
      draw(now);
      setT(Math.floor(now * 20) / 20);
      const f = finger(now);
      const el = $('finger'); if (el) Object.assign(el.style, f ? { opacity: String(f.near), transform: `translate(${f.x}px, ${f.y}px) scale(${f.down ? 0.78 : 1.15 - f.near * 0.1})` } : { opacity: '0' });
    };
    // From outside, the film starts at 0.
    window.film = { length: LENGTH - START, cuts: CUTS.map((c) => c - START), draw: (s) => at(s + START), finger: (s) => finger(s + START), clip: (s) => s + START - PHONE[0] + 0.5 };
    at(START);
    if (new URLSearchParams(window.location.search).get('film') === 'render') return;
    const begun = performance.now();
    let frame = requestAnimationFrame(function next(now) { at(START + (((now - begun) / 1000) % (LENGTH - START))); frame = requestAnimationFrame(next); });
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  if (!ready) return null;
  const mood: Mood = t > NAME - 0.1 ? 'happy' : 'calm';
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TracklingsTheme fonts={FONTS}>
        <div className="film"><div id="world">
          <div id="night" /><div id="glow" />
          <div id="flood" style={{ background: roomOf('food'), visibility: 'hidden' }} />
          {t < 4.2 ? <div className="stage first">
            <div id="bar"><div id="barA"><i id="barFill" /></div><div id="barB" /></div>
            <div id="hero"><Character kit="food" mood={t < 3 ? 'alert' : t < 3.3 ? 'worried' : 'happy'} size={270} /></div>
          </div> : null}
          {SHOTS.map((s) => (t >= s.from - 0.7 && t < s.to + 0.7 ? <div key={s.kit} id={`room-${s.kit}`} className="room" style={{ background: roomOf(s.kit), visibility: 'hidden' }}><div id={`shot-${s.kit}`} className="shot"><Card kit={s.kit} cues={s.cues} t={t} /></div></div> : null))}
          {t >= WALL[0] - 1.2 && t < COVERED + 0.1 ? <div className="deep"><div id="wall" style={{ visibility: 'hidden' }}>{KITS.map(([kit], i) => <Tile key={kit} kit={kit} i={i} t={t} />)}</div></div> : null}
          {t >= ROLLING[0] - 0.8 && t < ROLLING[1] + 0.1 ? ROLL.map(([kit, word]) => <div key={kit} id={`roll-${kit}`} className="room roll" style={{ background: FIELDS[kit].field, color: FIELDS[kit].ink, visibility: 'hidden' }}><div id={`face-${kit}`}><Character kit={kit} mood="happy" size={330} /></div><b id={`word-${kit}`}>{word}</b></div>) : null}
          {t >= END - 0.8 ? <div className="stage"><div className="cast">{KITS.map(([kit]) => <div key={kit} id={`end-${kit}`} style={{ opacity: 0 }}><Character kit={kit} mood={mood} size={74} blinks /></div>)}</div></div> : null}
          {t >= PHONE[0] - 1 && t < END + 0.6 ? <div id="taxi" className="room hand" style={{ background: FIELDS.ride.field, visibility: 'hidden' }}><div id="phone" style={{ opacity: 0 }}><video id="clip" src="/android.mp4" muted playsInline preload="auto" /></div></div> : null}
          <canvas id="scraps" />
          <div className="lines">{LINES.map(([, , text], i) => <p key={text} id={`line-${i}`} style={{ visibility: 'hidden' } as CSSProperties}>{text.split('|').map((line, n) => <Fragment key={n}>{n ? <br /> : null}{line.split(' ').map((w, k) => <span key={k}><b>{w}</b></span>)}</Fragment>)}</p>)}</div>
          <div className="sign"><h1 id="sign" aria-label="Tracklings">{[...'Tracklings'].map((c, i) => <i key={i} style={{ opacity: 0 }}>{c}</i>)}</h1><p id="where" style={{ opacity: 0 }}>21 free kits for React Native<br /><b>github.com/vishaal2002/tracklings</b></p></div>
        </div><div id="finger" /><div className="lens" /><div id="grain" /></div>
      </TracklingsTheme>
    </GestureHandlerRootView>
  );
}
