import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import { memo, useEffect, useState, type CSSProperties } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FONTS } from '../app/controls';
import { KITS, sample } from '../app/samples';
import { FIELDS, TracklingsCard, TracklingsTheme, type KitId, type KitStates, type Mood, type Status } from '../src';
import { Character } from '../src/character/Character';
import './film.css';

/**
 * The launch film, played by the real cards. Open /?film to watch it, or run `npm run film` to render it.
 * Everything here is a function of `t`, in seconds, so each frame can be drawn on its own.
 * Playback starts at START, with the words already up: nobody waits for a fade in a feed.
 */
const START = 1.2, LENGTH = 37;
/** Where one renderer can hand over to the next without the join showing. */
const CUTS = [START, 12.5, 23.5, 29.5];

type Cue = [at: number, p: number, status?: Status];
/** A finger stroke. `x` and `y` are measured from the middle of the character, or of the card. */
type Stroke = { from: number; to: number; on?: 'character' | 'card'; path: [at: number, x: number, y: number][] };
type Shot = { kit: KitId; from: number; to: number; cues: Cue[]; fingers?: Stroke[]; close?: [scale: number, x: number, y: number]; /** When the camera pulls back. */ back: [from: number, to: number] };

const SHOTS: Shot[] = [
  { kit: 'food', from: 4, to: 9.5, cues: [[0, 0], [5, 0.25], [5.9, 0.5], [6.8, 0.75], [7.9, 1]], close: [2.5, 150, 40], back: [4.25, 5.6] },
  { kit: 'match', from: 9.5, to: 12.5, cues: [[0, 0.7]], close: [1.5, 0, 20], back: [9.45, 10.1],
    fingers: [{ from: 10.2, to: 11.02, path: [[10.2, 0, 0], [10.42, 0, 0], [10.7, -70, -46], [10.84, -86, -34], [11.02, 34, -74]] }] },
  { kit: 'water', from: 12.5, to: 15, cues: [[0, 0.3]], close: [1.5, 0, 30], back: [12.45, 13],
    fingers: [{ on: 'card', from: 13, to: 13.08, path: [[13, -190, -82]] }, { on: 'card', from: 13.6, to: 13.68, path: [[13.6, -186, -80]] }, { on: 'card', from: 14.2, to: 14.28, path: [[14.2, -192, -78]] }] },
  { kit: 'focus', from: 15, to: 17.5, cues: [[0, 0.35]], close: [1.75, 0, 62], back: [16.75, 17.4],
    fingers: [{ from: 15.7, to: 16.65, path: [[15.7, 0, -100]] }] },
  { kit: 'flight', from: 17.5, to: 23.5, cues: [[0, 0.5], [19.5, 0.5, 'late'], [21.3, 0.5, 'cancelled']], close: [1.9, 108, 50], back: [18.75, 19.6],
    fingers: [{ from: 18.1, to: 18.18, path: [[18.1, 0, 0]] }] },
];

const LINES: [from: number, to: number, text: string][] = [
  [0.4, 2.95, 'This is a progress bar.'],
  [3.05, 4.9, 'This is a Trackling.'],
  [5, 7.7, 'It carries your order.'],
  [7.9, 9.4, 'All the way to the door.'],
  [9.7, 12.3, 'Pick it up. Throw it.'],
  [12.7, 14.8, 'Tap to pour.'],
  [15.1, 17.3, 'Pinch out the flame.'],
  [17.7, 19.3, 'Loop the loop.'],
  [19.6, 21.2, 'Late? It worries.'],
  [21.4, 23.3, 'Cancelled? It takes it hard.'],
  [23.8, 25.9, '21 of them.'],
  [26.1, 29.3, 'In your colours.'],
  [29.8, 32.3, 'Even when the app is closed.'],
];
const WALL = [23.5, 29.5] as const, PHONE = [29.5, 32.5] as const, END = 32.5;
const REPAINTS: [number, string | null][] = [[0, null], [26, '#0A5CFF'], [26.9, '#FF4B33'], [27.8, '#17181C'], [28.6, null]];

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const during = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const out = (x: number) => 1 - (1 - x) ** 4;
const inOut = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
/** A landing: squashes, then rings out. */
const ring = (s: number, f = 17, fade = 7) => (s < 0 ? 0 : Math.exp(-s * fade) * Math.cos(s * f));
const last = <T extends [number, ...unknown[]]>(list: readonly T[], t: number) => list.filter(([at]) => at <= t).at(-1)!;

const $ = (id: string) => document.getElementById(id);
const place = (id: string, transform: string, opacity = 1, extra: Partial<CSSStyleDeclaration> = {}) => { const el = $(id); if (el) Object.assign(el.style, { transform, opacity: String(opacity), ...extra }); };

/** Moves the camera, lights and words. The cards move themselves. */
function draw(t: number) {
  // Opening: a bar, then something better falls on it.
  const hit = t - 3, fall = during(t, 2.52, 3);
  const snap = Math.max(0, hit), drop = snap * snap * 900;
  place('bar', `translateY(${ring(hit, 40, 14) * 4}px)`, 1 - during(t, 3.4, 3.8));
  place('barA', `translate(${-snap * 150}px, ${drop - snap * 160}px) rotate(${-snap * 95}deg)`);
  place('barB', `translate(${snap * 170}px, ${drop - snap * 190}px) rotate(${snap * 120}deg)`);
  const grown = $('barFill'); if (grown) grown.style.width = `${38 + Math.floor(t / 0.6) * 2}%`;
  const squash = hit < 0 ? 0.1 : -ring(hit) * 0.34;
  place('hero', `translateY(${hit < 0 ? -760 * (1 - fall * fall) : 0}px) scale(${1 - squash * 0.8}, ${1 + squash})`, t > 2.4 && t < 4 ? 1 : 0);

  for (const s of SHOTS) {
    const id = `shot-${s.kit}`, [zoom, x, y] = s.close ?? [1, 0, 0];
    const back = inOut(during(t, ...s.back));
    const leave = during(t, s.to - 0.28, s.to) ** 3;
    const k = zoom + (1 - zoom) * back, far = 1 - back;
    const sway = Math.sin((t - s.from) * 0.9) * 1.6 * back;
    place(id, `translate(${x * far * k}px, ${y * far * k - leave * 40}px) rotate(${far * -3.5}deg) scale(${k * (1 - leave * 0.2)})`, t >= s.from && t < s.to ? 1 - leave : 0, { filter: leave ? `blur(${leave * 10}px)` : 'none' });
    // No perspective, and no reflection up close: Chrome draws those layers small and stretches them.
    $(id)?.classList.toggle('polished', back > 0.45);
    const wall = $(id)?.parentElement; if (wall) wall.style.transform = `translateX(${sway}px)`;
  }

  const w = during(t, ...WALL);
  place('wall', `translate3d(${60 - w * 120}px, ${360 - w * 1060}px, ${-560 + inOut(during(t, 23.5, 25)) * 260}px) rotateX(${50 - w * 14}deg) rotateZ(${-24 + w * 16}deg)`, during(t, 23.5, 23.8) * (1 - during(t, 29.25, 29.5)));

  const p = out(during(t, 29.45, 30.5)), gone = during(t, 32.2, 32.5) ** 2;
  place('phone', `perspective(1400px) translateY(${(1 - p) * 620 - gone * 80}px) rotateX(${(1 - p) * 34 + 5}deg) rotateY(${-13 + during(t, 29.5, 32.5) * 20}deg)`, p * (1 - gone));

  KITS.forEach(([kit], i) => {
    const at = 32.6 + ((i * 8) % 21) * 0.055, land = at + 0.42, s = t - land;
    const f = during(t, at, land), cheer = Math.max(0, Math.sin(clamp((t - 34.5 - (i % 7) * 0.035) / 0.46) * Math.PI)) * 26;
    const q = s < 0 ? 0.08 : -ring(s, 19, 8) * 0.24;
    place(`end-${kit}`, `translateY(${s < 0 ? -720 * (1 - f * f) : -cheer}px) scale(${1 - q * 0.7}, ${1 + q})`, t >= at ? 1 : 0);
  });
  const sign = out(during(t, 34.45, 35.1));
  place('sign', `translateY(${(1 - sign) * 26}px)`, sign);
  place('where', `translateY(${(1 - out(during(t, 34.8, 35.4))) * 18}px)`, during(t, 34.8, 35.2));

  LINES.forEach(([from, to, text], i) => {
    const el = $(`line-${i}`); if (!el) return;
    el.style.visibility = t >= from && t < to ? 'visible' : 'hidden';
    const off = during(t, to - 0.16, to);
    [...el.children].forEach((word, k) => { const r = out(during(t, from + k * 0.055, from + k * 0.055 + 0.5)); Object.assign((word.firstChild as HTMLElement).style, { transform: `translateY(${(1 - r) * 108}%)`, opacity: String(1 - off) }); });
    void text;
  });

  // The room takes the colour of whoever is on stage.
  const on = SHOTS.find((s) => t >= s.from && t < s.to)?.kit;
  const tint = on ? (on === 'flight' && t > 21.3 ? '#8d8b93' : FIELDS[on].field) : t < 3 ? '#8a8d96' : t < 4 ? FIELDS.food.field : t < 26 ? '#87A5FF' : t < 29.5 ? last(REPAINTS, t)[1] ?? '#87A5FF' : '#FFCB2E';
  const glow = $('glow'); if (glow) { glow.style.background = tint; glow.style.opacity = String(t < 3 ? 0.13 * during(t, 0, 1) : 0.62 + 0.38 * Math.max(0, ring(hit, 0, 3)) * (t < 4 ? 1 : 0)); }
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
    o = [r.x + r.width / 2, r.y + r.height / 2]; homes.set(key, o);
  }
  const k = Math.max(0, f.path.findLastIndex(([at]) => at <= t)), a = f.path[k]!, b = f.path[k + 1] ?? a;
  const m = b === a ? 0 : during(t, a[0], b[0]), e = m * m * (3 - 2 * m);
  return { x: o[0] + a[1] + (b[1] - a[1]) * e, y: o[1] + a[2] + (b[2] - a[2]) * e, down: t >= f.from && t <= f.to, near: Math.min(during(t, f.from - 0.34, f.from), 1 - during(t, f.to, f.to + 0.3)) };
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
  return <div className="tile"><TracklingsCard kit={kit} state={sample(kit, t > 24.6 + i * 0.03 ? 0.72 : 0.3) as never} colors={color ? { field: color } : undefined} /></div>;
}, (a, b) => a.t === b.t || (last(REPAINTS, a.t - a.i * 0.022) === last(REPAINTS, b.t - b.i * 0.022) && a.t > 24.6 + a.i * 0.03 === b.t > 24.6 + b.i * 0.03));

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
    window.film = { length: LENGTH - START, cuts: CUTS.map((c) => c - START), draw: (s) => at(s + START), finger: (s) => finger(s + START), clip: (s) => s + START - PHONE[0] + 0.8 };
    at(START);
    if (new URLSearchParams(window.location.search).get('film') === 'render') return;
    const begun = performance.now();
    let frame = requestAnimationFrame(function next(now) { at(START + (((now - begun) / 1000) % (LENGTH - START))); frame = requestAnimationFrame(next); });
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  if (!ready) return null;
  const mood: Mood = t > 34.4 ? 'happy' : 'calm';
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TracklingsTheme fonts={FONTS}>
        <div className="film">
          <div id="glow" /><div className="floor" />
          <div className="stage">
            {t < 4.2 ? <>
              <div id="bar"><div id="barA"><i id="barFill" /></div><div id="barB" /></div>
              <div id="hero"><Character kit="food" mood={t < 3 ? 'alert' : t < 3.3 ? 'worried' : 'happy'} size={250} /></div>
            </> : null}
            {SHOTS.map((s) => (t >= s.from - 0.7 && t < s.to + 0.1 ? <div key={s.kit} className="spot"><div id={`shot-${s.kit}`} className="shot" style={{ opacity: 0 }}><Card kit={s.kit} cues={s.cues} t={t} /></div></div> : null))}
            {t >= 31.8 ? <div className="cast">{KITS.map(([kit]) => <div key={kit} id={`end-${kit}`} style={{ opacity: 0 }}><Character kit={kit} mood={mood} size={74} blinks /></div>)}</div> : null}
          </div>
          {t >= WALL[0] - 1 && t < WALL[1] + 0.1 ? <div className="deep"><div id="wall" style={{ opacity: 0 }}>{KITS.map(([kit], i) => <Tile key={kit} kit={kit} i={i} t={t} />)}</div></div> : null}
          {t >= PHONE[0] - 1 && t < END + 0.1 ? <div className="hand"><div id="phone" style={{ opacity: 0 }}><video id="clip" src="/android.mp4" muted playsInline preload="auto" /></div></div> : null}
          <div className="lines">{LINES.map(([, , text], i) => <p key={text} id={`line-${i}`} style={{ visibility: 'hidden' } as CSSProperties}>{text.split(' ').map((w, k) => <span key={k}><b>{w}</b></span>)}</p>)}</div>
          <div className="sign"><h1 id="sign" style={{ opacity: 0 }}>Tracklings</h1><p id="where" style={{ opacity: 0 }}>21 free kits for React Native<br /><b>github.com/vishaal2002/tracklings</b></p></div>
          <div id="finger" /><div className="lens" /><div id="grain" />
        </div>
      </TracklingsTheme>
    </GestureHandlerRootView>
  );
}
