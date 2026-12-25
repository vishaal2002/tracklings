import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FONTS } from '../app/controls';
import { usePlay } from '../app/play';
import { KITS } from '../app/samples';
import { codeFor, CORNERS, PLAIN, TINS } from '../app/studio';
import { TracklingsCard } from '../src/Card';
import { fieldFor } from '../src/core/palette';
import type { KitId, Look, Status } from '../src/core/types';
import { TracklingsTheme } from '../src/theme';
import { Code, Exhibit, LiveCard, useCopy, type Paint } from './cards';
import { Coffee, CoffeeButton } from './Coffee';
import { INSTALL, NAME, REPO_URL } from './name';
import './site.css';

export default function Site() {
  const [ready, error] = useFonts({ Gabarito_400Regular, Gabarito_700Bold });
  const [paint, setPaint] = useState<Paint>({ color: null, radius: 34, night: false });
  const look = useMemo<Look>(() => ({ scheme: paint.night ? 'dark' : 'light', colors: paint.color ? { field: paint.color } : undefined }), [paint.night, paint.color]);
  useCarefulTouch();
  if (!ready && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TracklingsTheme fonts={FONTS}>
        <div className="page">
          <header className="nav">
            <a className="brand" href="#top"><Mark />{NAME}</a>
            <nav aria-label="Page">
              <a href="#story">How it works</a>
              <a href="#kits">Kits</a>
              <a href="#outside">Widgets</a>
              <a href={REPO_URL} target="_blank" rel="noopener">GitHub</a>
              <CoffeeButton className="tip" />
            </nav>
          </header>
          <main id="top">
            <Hero paint={paint} look={look} />
            <Story paint={paint} look={look} />
            <Gallery paint={paint} setPaint={setPaint} />
            <States look={look} radius={paint.radius} />
            <Outside />
            <Coffee look={look} />
          </main>
          <footer className="foot">
            <span>{NAME}, free under the MIT licence</span>
            <a href={REPO_URL} target="_blank" rel="noopener">GitHub</a>
            <a href="/?app">Open the demo app</a>
          </footer>
        </div>
      </TracklingsTheme>
    </GestureHandlerRootView>
  );
}

/** Someone looking out of a display case. */
function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--ink)" />
      <path d="M6 26a10 10 0 0 1 20 0Z" fill="var(--paper)" />
      <g className="eyes" fill="var(--ink)"><circle cx="12.8" cy="21.8" r="1.5" /><circle cx="19.2" cy="21.8" r="1.5" /></g>
    </svg>
  );
}

/**
 * Once a character has been picked up, a thumb moves it instead of the page.
 * Only characters listen. A listener on the whole page would make every scroll wait for JavaScript.
 */
function useCarefulTouch() {
  useEffect(() => {
    let since = 0, mine = false;
    const start = (e: TouchEvent) => { since = e.timeStamp; mine = true; };
    const move = (e: TouchEvent) => {
      if (!mine) return;
      if (e.timeStamp - since > 140 && e.cancelable) e.preventDefault(); else mine = false;
    };
    const stop = new AbortController();
    const listen = (within: Element) => {
      for (const el of within.querySelectorAll<HTMLElement>('[data-testid="tracklings-character"]')) {
        el.addEventListener('touchstart', start, { passive: true, signal: stop.signal });
        el.addEventListener('touchmove', move, { passive: false, signal: stop.signal });
      }
    };
    // Cards are built as you scroll. Adding the same listener twice does nothing.
    const built = new MutationObserver((all) => { for (const m of all) if (m.addedNodes.length && m.target instanceof Element) listen(m.target); });
    listen(document.body);
    built.observe(document.body, { childList: true, subtree: true });
    return () => { built.disconnect(); stop.abort(); };
  }, []);
}

/** A set of radio buttons that can look like anything. */
function Choice<T extends string | number>({ legend, name, className, options, value, onPick }: { legend: string; name: string; className: string; options: [T, string, ReactNode?][]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className={`choice ${className}`}>
      <legend>{legend}</legend>
      {options.map(([id, label, face]) => (
        <label key={id} title={face ? label : undefined}>
          <input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} aria-label={label} />
          {face ?? <span>{label}</span>}
        </label>
      ))}
    </fieldset>
  );
}

const SHOW: [KitId, string, string, number][] = [
  ['ride', 'Ride', 'Tap the car', 0.4],
  ['event', 'Event', 'Slide a finger to move the lights', 0.5],
  ['water', 'Water', 'Tap the glass to pour', 0.4],
  ['food', 'Food order', 'Hold the bowl, then throw it', 0],
  ['focus', 'Focus', 'Hold the flame to put it out', 0.4],
  ['match', 'Match', 'Hold the ball and throw it', 0.7],
  ['flight', 'Flight', 'Tap the plane', 0.55],
];

/** A ring of real cards on a polished floor. The one in front is live. */
function Hero({ paint, look }: { paint: Paint; look: Look }) {
  const [now, setNow] = useState(0);
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setOpen(true), 120); return () => clearTimeout(timer); }, []);
  // The ring turns until someone joins in, once around at most.
  useEffect(() => {
    if (mine || now === SHOW.length - 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => { if (!document.hidden && window.scrollY < window.innerHeight / 2) setNow(now + 1); }, 5200);
    return () => clearInterval(timer);
  }, [mine, now]);
  const go = (i: number) => { setMine(true); setNow(i); };
  const n = SHOW.length, half = Math.floor(n / 2);
  const f = fieldFor(SHOW[now]![0], 'live', look);
  return (
    <section className="hero" style={{ '--tint': f.field } as CSSProperties}>
      <div className="light" aria-hidden />
      <div className="pitch">
        <h1>Status cards people want to touch</h1>
        <p className="lede">21 live cards for React Native, each with its own character, real physics and every state. All free.</p>
        <div className="keys">
          <a className="key" href="#kits">See the kits</a>
          <a className="key ghost" href={REPO_URL} target="_blank" rel="noopener">Get the code</a>
        </div>
      </div>
      <div className={open ? 'ring open' : 'ring'} onPointerDown={() => setMine(true)}>
        {SHOW.map(([kit, label, note, p], i) => {
          const d = ((i - now + n + half) % n) - half;
          return (
            <div key={kit} className="slot" style={{ '--d': d, '--far': Math.abs(d), zIndex: 9 - Math.abs(d), borderRadius: paint.radius } as CSSProperties}>
              <div inert={d !== 0}><LiveCard kit={kit} p={p} paint={paint} note={note} /></div>
              {d !== 0 ? <button className="turn" tabIndex={-1} aria-hidden onClick={() => go(i)} title={label} /> : null}
            </div>
          );
        })}
      </div>
      <Choice legend="Card in front" name="stage" className="words" options={SHOW.map(([, label], i) => [i, label])} value={now} onPick={go} />
    </section>
  );
}

const PLOT: [string, string][] = [['accepted', 'Accepted'], ['cooking', 'Cooking'], ['on_the_way', 'On the way'], ['nearby', 'Nearby'], ['delivered', 'Delivered']];

/** Scrolling delivers the food. Each line of the story is one value of one prop. */
function Story({ paint, look }: { paint: Paint; look: Look }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    const marks = [...(track.current?.querySelectorAll('.beat') ?? [])];
    const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) setI(marks.indexOf(e.target)); }, { rootMargin: '-50% 0px -50% 0px' });
    marks.forEach((m) => seen.observe(m));
    return () => seen.disconnect();
  }, []);
  const p = i / (PLOT.length - 1);
  return (
    <section id="story" className="story" ref={track} style={{ '--tint': fieldFor('food', 'live', look).field } as CSSProperties}>
      <div className="scene">
        <h2><span>Change the step. </span><span>The scene plays itself.</span></h2>
        <ol className="plot">{PLOT.map(([id, label], k) => <li key={id} className={k === i ? 'now' : undefined} aria-current={k === i ? 'step' : undefined}>{label}</li>)}</ol>
        <div className="show">
          <LiveCard kit="food" p={p} paint={paint} />
          <Code label="The code for this moment">{`<FoodOrder\n  step="${PLOT[i]![0]}"\n  eta={${Math.round(34 * (1 - p))}}\n/>`}</Code>
        </div>
      </div>
      {PLOT.map(([id], k) => <div key={id} className="beat" style={{ top: `${k * 20}%` }} aria-hidden />)}
    </section>
  );
}

function Gallery({ paint, setPaint }: { paint: Paint; setPaint: (p: Paint) => void }) {
  const set = (part: Partial<Paint>) => setPaint({ ...paint, ...part });
  const custom = paint.color !== null && !TINS.some(([c]) => c === paint.color);
  const swatch = (color: string) => <i style={{ background: color }} />;
  return (
    <section id="kits" className="gallery">
      <h2>Play with all 21</h2>
      <p className="lede">Then pick your colour. The text, scenery and characters repaint together, and the words stay readable.</p>
      <Install />
      <div className="hall">
        <ul className="hang">{KITS.map(([kit, name], i) => <Exhibit key={kit} kit={kit} name={name} i={i} paint={paint} />)}</ul>
        <div className="dock" role="group" aria-label="Change how every card looks">
          <Choice legend="Colour" name="colour" className="dots" value={custom ? 'custom' : paint.color ?? 'own'} onPick={(c) => set({ color: c === 'own' ? null : c })}
            options={[['own', 'Original colours', <i key="own" className="own" />], ...TINS.map(([c, label]): [string, string, ReactNode] => [c, label, swatch(c)])]} />
          <label className={custom ? 'mix on' : 'mix'}>
            <input type="color" value={paint.color ?? '#7A5CFF'} onChange={(e) => set({ color: e.target.value.toUpperCase() })} />
            <span>Your colour</span>
          </label>
          <Choice legend="Corners" name="corners" className="seg corners" options={CORNERS} value={paint.radius} onPick={(radius) => set({ radius })} />
          <Choice legend="Card theme" name="theme" className="seg" options={[['light', 'Light'], ['dark', 'Dark']]} value={paint.night ? 'dark' : 'light'} onPick={(t) => set({ night: t === 'dark' })} />
        </div>
      </div>
    </section>
  );
}

/** One line puts all 21 in your app. */
function Install() {
  const [copied, copy] = useCopy();
  return (
    <div className="install">
      <code tabIndex={0}>{INSTALL}</code>
      <button className="copy" onClick={() => copy(INSTALL)} aria-live="polite">{copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy' : 'Copy'}</button>
    </div>
  );
}

const STATES: [Status, string][] = [['live', 'On time'], ['late', 'Late'], ['offline', 'Offline'], ['paused', 'Paused'], ['cancelled', 'Cancelled'], ['failed', 'Failed']];

function States({ look, radius }: { look: Look; radius: number }) {
  const [p, setP] = useState(0.4);
  const [status, setStatus] = useState<Status>('late');
  const { state, on } = usePlay('flight', p, status);
  return (
    <section id="states" className="states">
      <h2>Bad news is designed too</h2>
      <p className="lede">Late, offline, cancelled, failed. Pass the status and the card works out the words, the colour and the face.</p>
      <div className="bench" style={{ '--tint': fieldFor('flight', status, look).field } as CSSProperties}>
        <div className="try">
          <Choice legend="Status" name="status" className="words" options={STATES} value={status} onPick={setStatus} />
          <TracklingsCard kit="flight" state={state as never} radius={radius} colors={look.colors} scheme={look.scheme} {...on} />
          <label className="trip"><span>Journey</span><input type="range" min={0} max={1} step={0.02} value={p} onChange={(e) => setP(Number(e.target.value))} style={{ '--p': p } as CSSProperties} /></label>
        </div>
        <Code label="The code for this card">{codeFor('flight', state, { ...PLAIN, color: look.colors?.field ?? null, radius, night: look.scheme === 'dark' })}</Code>
      </div>
    </section>
  );
}

function Outside() {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) void el.play().catch(() => {}); else el.pause(); }, { threshold: 0.4 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <section id="outside" className="outside">
      <div className="say">
        <h2>Still there when the app is closed</h2>
        <p className="lede">On Android, the same data drives a home screen widget and a live notification. Recorded from the demo app.</p>
      </div>
      <video ref={video} src="/android.mp4" poster="/android.jpg" width={960} height={1056} muted loop playsInline controls preload="metadata" aria-label="A ride on an Android home screen widget, then the same ride in the notifications" />
    </section>
  );
}
