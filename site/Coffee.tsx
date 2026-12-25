import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import type { Art } from '../src/character/art';
import { Character } from '../src/character/Character';
import { fieldFor, type Field } from '../src/core/palette';
import type { KitId, Look, Mood } from '../src/core/types';
import { KITS } from '../app/samples';
import { useInView } from './cards';
import { COFFEE_URL, REPO_URL, SPONSOR_URL } from './name';

/** The 22nd character: a cup, drawn on the same 100 x 100 grid as the rest. */
const CUP: Art = {
  behind: 1,
  shapes: [
    { tone: 'shade', d: 'M68 42h8a16 16 0 0 1 0 32h-10v-9h9a7 7 0 0 0 0-14h-7Z' },
    { tone: 'base', d: 'M16 32H72V68a24 24 0 0 1-24 24H40a24 24 0 0 1-24-24Z' },
    { tone: 'light', d: 'M16 32H24V70a22 22 0 0 0 11 21.4A24 24 0 0 1 16 68Z' },
    { tone: 'shade', d: 'M16 32a28 8 0 1 0 56 0a28 8 0 1 0-56 0Z' },
    { tone: 'accent', d: 'M20.5 32a23.5 5.4 0 1 0 47 0a23.5 5.4 0 1 0-47 0Z' },
  ],
  face: { x: 46, y: 60, s: 0.92 },
};
const CHINA: Field = { field: '#FFCB2E', ink: '#352600', soft: '#6B3A17', prop: '#FFFDF6', face: '#2B1B05', shade: '#E9DFC8' };

function Cup({ size, mood, lookX, lookY, awake }: { size: number; mood: Mood; lookX?: SharedValue<number>; lookY?: SharedValue<number>; awake?: SharedValue<number> }) {
  return <Character kit="food" art={CUP} paint={CHINA} mood={mood} size={size} lookX={lookX} lookY={lookY} blinks awake={awake} />;
}

/** The same button wherever it appears. The cup cheers up when you reach for it. */
export function CoffeeButton({ className, onNear, children = 'Buy me a coffee' }: { className: string; onNear?: (near: boolean) => void; children?: ReactNode }) {
  const [near, setNear] = useState(false);
  const feel = (on: boolean) => { setNear(on); onNear?.(on); };
  return (
    <a className={className} href={COFFEE_URL} target="_blank" rel="noopener" onPointerEnter={() => feel(true)} onPointerLeave={() => feel(false)} onFocus={() => feel(true)} onBlur={() => feel(false)}>
      <span className="cup" aria-hidden><Cup size={30} mood={near ? 'happy' : 'calm'} /></span>
      {children}
    </a>
  );
}

/** Everyone turns up for coffee, watches your pointer, and jumps when you reach for the button. */
export function Coffee({ look }: { look: Look }) {
  const box = useRef<HTMLElement>(null);
  const { visible } = useInView(box);
  const gazeX = useSharedValue(0), gazeY = useSharedValue(0);
  const [near, setNear] = useState(false);
  const follow = (e: PointerEvent) => { gazeX.set(e.clientX); gazeY.set(e.clientY); };
  return (
    <section id="coffee" ref={box} className={near ? 'coffee near' : 'coffee'} onPointerMove={follow}>
      <div className="counter">
        <div className="offer">
          <h2>All 21 are free. Coffee is welcome.</h2>
          <p>If a kit saves you an afternoon, buy me a coffee.</p>
          <div className="keys">
            <CoffeeButton className="key big" onNear={setNear} />
            <a className="plain" href={SPONSOR_URL} target="_blank" rel="noopener">Sponsor monthly</a>
            <a className="plain" href={REPO_URL} target="_blank" rel="noopener">Star it on GitHub</a>
          </div>
        </div>
        <div className="mug" aria-hidden>
          <svg className="steam" viewBox="0 0 100 60">
            {['M30 58C18 44 42 32 30 18S34 4 32 0', 'M50 58C38 44 62 32 50 18S54 4 52 0', 'M70 58C58 44 82 32 70 18S74 4 72 0'].map((d) => <path key={d} d={d} />)}
          </svg>
          <Watcher gazeX={gazeX} gazeY={gazeY}>{(x, y) => <Cup size={300} mood={near ? 'happy' : 'calm'} lookX={x} lookY={y} awake={visible} />}</Watcher>
        </div>
        <div className="crowd" aria-hidden>
          {KITS.map(([kit], i) => <Fan key={kit} i={i} kit={kit} mood={near ? 'happy' : 'calm'} look={look} gazeX={gazeX} gazeY={gazeY} awake={visible} />)}
        </div>
      </div>
    </section>
  );
}

function Fan({ i, kit, mood, look, awake, ...gaze }: { i: number; kit: KitId; mood: Mood; look: Look; gazeX: SharedValue<number>; gazeY: SharedValue<number>; awake: SharedValue<number> }) {
  return (
    <div className="fan" style={{ transitionDelay: `${(i % 7) * 28}ms` }}>
      <Watcher {...gaze}>{(x, y) => <Character kit={kit} mood={mood} paint={fieldFor(kit, 'live', look)} size={62} lookX={x} lookY={y} blinks awake={awake} />}</Watcher>
    </div>
  );
}

/** Turns the pointer's place on screen into where these eyes should look. */
function Watcher({ gazeX, gazeY, children }: { gazeX: SharedValue<number>; gazeY: SharedValue<number>; children: (x: SharedValue<number>, y: SharedValue<number>) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const cx = useSharedValue(0), cy = useSharedValue(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Seats only move when the page does, so measure when the crowd comes into view or resizes.
    const measure = () => { const r = el.getBoundingClientRect(); cx.set(r.left + r.width / 2); cy.set(r.top + r.height / 2); };
    const seen = new IntersectionObserver(measure, { threshold: [0, 0.5, 1] }), resized = new ResizeObserver(measure);
    seen.observe(el); resized.observe(document.documentElement);
    return () => { seen.disconnect(); resized.disconnect(); };
  }, [cx, cy]);
  const lookX = useDerivedValue(() => withSpring(gazeX.get() ? Math.max(-1, Math.min(1, (gazeX.get() - cx.get()) / 220)) : 0, { duration: 320, dampingRatio: 0.85 }));
  const lookY = useDerivedValue(() => withSpring(gazeY.get() ? Math.max(-1, Math.min(1, (gazeY.get() - cy.get()) / 160)) : 0, { duration: 320, dampingRatio: 0.85 }));
  return <div ref={box}>{children(lookX, lookY)}</div>;
}
