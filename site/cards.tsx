import { memo, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { usePlay } from '../app/play';
import { codeFor, PLAIN } from '../app/studio';
import { HINTS, NAMES } from '../app/samples';
import { TracklingsCard } from '../src/Card';
import { fieldFor } from '../src/core/palette';
import type { KitId, Look } from '../src/core/types';
import { COFFEE_URL } from './name';

export type Paint = { color: string | null; radius: number; night: boolean };

/** Cards waiting to be built. One at a time with a breath between them, newest first, because that's the one closest to view. */
const waiting: (() => void)[] = [];
let building = false;
function buildNext() {
  const build = waiting.pop();
  building = !!build;
  if (!build) return;
  build();
  setTimeout(buildNext, 24);
}

/** Builds a card shortly before it scrolls in, and lets it sleep while it's out of view. */
export function useInView(ref: RefObject<HTMLElement | null>): { built: boolean; visible: SharedValue<number> } {
  const visible = useSharedValue(0);
  const [built, setBuilt] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const near = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) return; near.disconnect(); waiting.push(() => setBuilt(true)); if (!building) buildNext(); }, { rootMargin: '1200px' });
    const seen = new IntersectionObserver(([e]) => visible.set(e?.isIntersecting ? 1 : 0));
    near.observe(el); seen.observe(el);
    return () => { near.disconnect(); seen.disconnect(); };
  }, [ref, visible]);
  return { built, visible };
}

/** One live card. `wait` delays a repaint, so a new colour rolls across the wall. */
export const LiveCard = memo(function LiveCard({ kit, p, paint, note, wait = 0 }: { kit: KitId; p: number; paint: Paint; note?: string; wait?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const { built, visible } = useInView(box);
  const { state, setState, on } = usePlay(kit, p);
  const [shown, setShown] = useState(paint);
  useEffect(() => {
    const timer = setTimeout(() => setShown(paint), wait);
    return () => clearTimeout(timer);
  }, [paint, wait]);
  const pause = useCallback((stop: boolean) => setState((s) => ({ ...s, status: stop ? 'paused' : 'live' })), [setState]);
  const [look, setLook] = useState<Look>(() => lookOf(shown));
  useEffect(() => setLook(lookOf(shown)), [shown]);
  return (
    <div ref={box} className="card" style={{ background: built ? undefined : fieldFor(kit, 'live', look).field, borderRadius: shown.radius }}>
      {built ? <TracklingsCard kit={kit} state={(note ? { ...state, note } : state) as never} visible={visible} radius={shown.radius} colors={look.colors} scheme={look.scheme} {...on} onPause={pause} /> : null}
    </div>
  );
});
const lookOf = (d: Paint): Look => ({ scheme: d.night ? 'dark' : 'light', colors: d.color ? { field: d.color } : undefined });

/** Copies text, and says for two seconds whether it worked. */
export function useCopy() {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  useEffect(() => {
    if (copied === 'no') return;
    const timer = setTimeout(() => setCopied('no'), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = (text: string) => { navigator.clipboard.writeText(text).then(() => setCopied('yes'), () => setCopied('failed')); };
  return [copied, copy] as const;
}

export const Exhibit = memo(function Exhibit({ kit, name, i, paint }: { kit: KitId; name: string; i: number; paint: Paint }) {
  const p = 0.3 + ((i * 7) % 5) * 0.11;
  const { state } = usePlay(kit, p);
  const [copied, copy] = useCopy();
  const [thanks, setThanks] = useState(false);
  const take = () => {
    copy(`import { ${NAMES[kit]} } from './tracklings';\n\n${codeFor(kit, state, { ...PLAIN, ...paint })}`);
    setThanks(true);
  };
  return (
    <li className="item">
      <LiveCard kit={kit} p={p} paint={paint} wait={i * 26} />
      <div className="about">
        <div>
          <h3>{name}</h3>
          <p role="status">{thanks ? <>It’s yours. <a href={COFFEE_URL} target="_blank" rel="noopener">Buy me a coffee</a> if it helps.</> : HINTS[kit]}</p>
        </div>
        <button className="copy" onClick={take} aria-live="polite">{copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy' : 'Copy code'}</button>
      </div>
    </li>
  );
});

/** Code with the props quiet and their values bright. A line that changes lights up. */
export function Code({ children, label }: { children: string; label: string }) {
  return (
    <pre tabIndex={0} aria-label={label}>
      {children.split('\n').map((line, i) => {
        const [, name, value] = /^(\s+[a-zA-Z]+)(=.*)$/.exec(line) ?? [];
        return <code key={`${i}${line}`}>{name ? <><i>{name}=</i>{value!.slice(1)}</> : line}{'\n'}</code>;
      })}
    </pre>
  );
}
