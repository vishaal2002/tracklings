import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { clamp, Ink, over, T, useWide, type Tone } from '../everyday/base';
import { feel } from '../parts/feel';
import { clock, cut, join, type Block } from './logic';
import { neck, usePool } from './pool';

const APath = Animated.createAnimatedComponent(Path);
const Y = 30, H = 76, HALF = H / 2, MID = Y + HALF, ALL = Y + H + 58;

/** A long drop with soft ends, pinched to `pinch` (0 to 1) at `at`. Wound the same way as every other piece. */
function bar(l: number, r: number, at: number, pinch: number) {
  'worklet';
  const wide = Math.max(2, r - l), c = Math.min(HALF, wide / 2), t = MID - HALF, b = MID + HALF, k = c * 0.55;
  const dip = pinch * (HALF - 1), s = 17 + pinch * 9, a = clamp(at, l + c + s, Math.max(l + c + s, r - c - s)), notch = pinch > 0.01 && r - l > 2 * (c + s);
  const low = notch ? `H${a - s}C${a - s * 0.4} ${b} ${a - s * 0.35} ${b - dip} ${a} ${b - dip}S${a + s * 0.4} ${b} ${a + s} ${b}` : '';
  const high = notch ? `H${a + s}C${a + s * 0.4} ${t} ${a + s * 0.35} ${t + dip} ${a} ${t + dip}S${a - s * 0.4} ${t} ${a - s} ${t}` : '';
  return `M${l} ${MID}C${l} ${MID + (b - MID) * 0.55} ${l + c - k} ${b} ${l + c} ${b}${low}H${r - c}C${r - c + k} ${b} ${r} ${MID + (b - MID) * 0.55} ${r} ${MID}C${r} ${MID - (MID - t) * 0.55} ${r - c + k} ${t} ${r - c} ${t}${high}H${l + c}C${l + c - k} ${t} ${l} ${MID - (MID - t) * 0.55} ${l} ${MID}Z`;
}

/**
 * Opening hours as one long drop. Stretch an end to open later. Swipe down through it to cut a break.
 * Push two pieces together and they're one again.
 */
export function CutHours({ blocks, open, close, snap = 30, least = 60, gap = 60, onChange, tone }: { blocks: Block[]; /** Minutes since midnight */ open: number; close: number; snap?: number; least?: number; gap?: number; onChange: (b: Block[]) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const px = w / (close - open), key = blocks.map((b) => b.join('-')).join(), flat = blocks.flatMap(([a, b]) => [(a - open) * px, (b - open) * px]);
  const pool = usePool(flat, { stiff: 260, damp: 15 });
  const live = useSharedValue(blocks.flat()), start = useSharedValue(blocks.flat());
  const mode = useSharedValue(0), which = useSharedValue(0), at = useSharedValue(0), pinch = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0), told = useSharedValue('');
  const split = useRef<number[] | null>(null);
  useEffect(() => {
    if (!w) return;
    live.set(blocks.flat());
    if (split.current) { pool.seat(split.current, flat); split.current = null; } else if (pool.goal.get().length !== flat.length) pool.seat(flat, flat); else pool.aim(flat);
  }, [key, w]);
  const send = useCallback((f: number[]) => { feel.tick(); const out: Block[] = []; for (let i = 0; i < f.length; i += 2) out.push([f[i]!, f[i + 1]!]); onChange(out); }, [onChange]);
  const settle = useCallback(() => { const j = join(blocks); if (j.length !== blocks.length) { feel.land(true); onChange(j); } }, [blocks, onChange]);
  const slice = useCallback((i: number, x: number) => {
    const next = cut(blocks, i, open + x / px, gap, least, snap);
    if (!next) { feel.land(false); return; }
    feel.land(true);
    // Both new ends start at the cut and spring back from it.
    const p = pool.now.get(); split.current = [...p.slice(0, i * 2 + 1), x - 1, x + 1, ...p.slice(i * 2 + 1)];
    onChange(next);
  }, [blocks, open, px, gap, least, snap, pool.now, onChange]);
  const pan = usePanGesture({
    minDistance: 5, shouldCancelWhenOutside: false,
    onBegin: (e) => { 'worklet'; sx.set(e.x); sy.set(e.y); },
    onActivate: (e) => {
      'worklet';
      const x = sx.get(), y = sy.get(), f = live.get();
      mode.set(0);
      if (y > Y + H + 24) return;
      start.set(f.slice()); told.set(f.join());
      for (let i = 0; i < f.length; i += 2) {
        const l = (f[i]! - open) * px, r = (f[i + 1]! - open) * px, grab = Math.min(26, (r - l) / 3);
        if (x < l - 16 || x > r + 16) continue;
        which.set(i); at.set(x);
        const across = Math.abs(e.x - x) > Math.abs(e.y - y);
        mode.set(!across ? 3 : x < l + grab ? 1 : x > r - grab ? 2 : 4);
        if (across) pool.grip(mode.get() === 2 ? i + 1 : i, mode.get() === 1 ? i + 1 : i + 2);
      }
      if (mode.get()) scheduleOnRN(feel.pickUp);
    },
    onUpdate: (e) => {
      'worklet';
      const m = mode.get(), i = which.get(); if (!m) return;
      if (m === 3) {
        const deep = clamp((Math.abs(e.y - sy.get()) - 4) / 44, 0, 1);
        pinch.set(deep);
        if (deep >= 1) { mode.set(0); pinch.set(0); scheduleOnRN(slice, i / 2, at.get()); }
        return;
      }
      const f = start.get().slice(), lo = i > 0 ? f[i - 1]! : open, hi = i + 2 < f.length ? f[i + 2]! : close, by = (e.x - sx.get()) / px, near = (v: number) => { 'worklet'; return Math.round(v / snap) * snap; };
      let a = f[i]!, b = f[i + 1]!, ra = a, rb = b;
      if (m === 1) { ra = clamp(a + by, lo, b - least); a = near(ra); }
      else if (m === 2) { rb = clamp(b + by, a + least, hi); b = near(rb); }
      else { const s = clamp(by, lo - a, hi - b); ra = a + s; rb = b + s; const q = near(s); a += q; b += q; }
      const g = f.map((v) => (v - open) * px); g[i] = (ra - open) * px; g[i + 1] = (rb - open) * px; pool.aim(g);
      f[i] = a; f[i + 1] = b;
      const t = f.join(); if (t !== told.get()) { told.set(t); live.set(f); scheduleOnRN(send, f); }
    },
    onFinalize: () => { 'worklet'; if (mode.get() !== 0) { pool.aim(live.get().map((v) => (v - open) * px)); scheduleOnRN(settle); } mode.set(0); pinch.set(withSpring(0, { duration: 420, dampingRatio: 0.35 })); pool.grip(-1, -1); },
  });
  const wet = useAnimatedProps(() => {
    const p = pool.now.get();
    let d = '';
    for (let i = 0; i + 1 < p.length; i += 2) {
      d += bar(p[i]!, p[i + 1]!, at.get(), which.get() === i ? pinch.get() : 0);
      const nx = p[i + 2];
      if (nx !== undefined) { const g = nx - p[i + 1]!; if (g < 15) d += neck(p[i + 1]! - HALF, MID, HALF, nx + HALF, MID, HALF, HALF * Math.pow(Math.max(0, 1 - Math.max(0, g) / 15), 1.4) * 0.9); }
    }
    return { d: d || 'M0 0' };
  });
  const ticks: number[] = []; for (let m = Math.ceil(open / 180) * 180; m <= close; m += 180) ticks.push(m);
  const nudge = (i: number, e: 0 | 1, by: number) => { const f = blocks.flat(), k = i * 2 + e, v = f[k]! + by, lo = e ? f[k - 1]! + least : k ? f[k - 1]! : open, hi = e ? f[k + 1] ?? close : f[k + 1]! - least; if (v >= lo && v <= hi) { f[k] = v; send(f); } };
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={pan}>
        <View style={{ height: ALL }}>
          {w > 0 && <>
            <Ink w={w} h={ALL}><Rect x={0} y={MID - 3} width={w} height={6} rx={3} fill={tone.soft} />
              {ticks.map((m) => <Rect key={m} x={Math.max(0, (m - open) * px - 1.5)} y={Y + H + 12} width={3} height={9} rx={1.5} fill={tone.ink} />)}
              <APath animatedProps={wet} fill={tone.prop} /></Ink>
            {ticks.map((m) => <T key={m} s={14} c={tone.ink} style={{ position: 'absolute', top: Y + H + 26, left: clamp((m - open) * px - 25, -10, w - 40), width: 50, textAlign: 'center' }}>{clock(m)}</T>)}
            {blocks.map(([a, b], i) => <View key={i}>
              <Edge k={i * 2} pool={pool.now} text={clock(a)} side={0} narrow={(b - a) * px < 112} name={`Opens ${clock(a)}`} onStep={(s) => nudge(i, 0, s * snap)} tone={tone} />
              <Edge k={i * 2 + 1} pool={pool.now} text={clock(b)} side={1} narrow={(b - a) * px < 112} name={`Closes ${clock(b)}`} onStep={(s) => nudge(i, 1, s * snap)} onCut={() => slice(i, ((a + b) / 2 - open) * px)} onJoin={i + 1 < blocks.length ? () => { const n = blocks.slice(); n.splice(i, 2, [a, blocks[i + 1]![1]]); onChange(n); } : undefined} tone={tone} />
            </View>)}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
function Edge({ k, pool, text, side, narrow, name, onStep, onCut, onJoin, tone }: { k: number; pool: SharedValue<number[]>; text: string; side: 0 | 1; narrow: boolean; name: string; onStep: (s: number) => void; onCut?: () => void; onJoin?: () => void; tone: Tone }) {
  // In a short piece the two times stack, so they never collide.
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: (pool.get()[k] ?? 0) + (side ? -76 : 0) }] }));
  return (
    <Animated.View pointerEvents="none" accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, ...(onCut ? [{ name: 'cut', label: 'Add a break' }] : []), ...(onJoin ? [{ name: 'join', label: 'Join with the next one' }] : [])]} onAccessibilityAction={(e) => { const a = e.nativeEvent.actionName; if (a === 'cut') onCut?.(); else if (a === 'join') onJoin?.(); else onStep(a === 'increment' ? 1 : -1); }}
      style={[{ position: 'absolute', left: 0, top: narrow ? MID - 22 + side * 22 : MID - 12, width: 76, paddingHorizontal: 15 }, at]}><T s={17} b c={over(tone.prop, tone)} lines={1} style={{ textAlign: side ? 'right' : 'left' }}>{text}</T></Animated.View>
  );
}
