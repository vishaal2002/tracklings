import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Ink, over, T, useWide, type Tone } from '../everyday/base';
import { feel } from '../parts/feel';
import { transfer } from './logic';
import { drop, neck, usePool } from './pool';

const APath = Animated.createAnimatedComponent(Path);
const TOP = 98, ROW = 262, H = 362, EMPTY = 25;
export type Share = { id: string; name: string; amount: number };

/** Biggest drop there's room for, whoever ends up with it. Area is money, so half the bill is half the liquid. */
const biggest = (w: number, n: number) => Math.min(92, (w - 10 * (n - 1)) / (2 * Math.sqrt(n)));
/** x, y, r for the bill, then for everyone. */
function place(amounts: number[], total: number, w: number, big: number) {
  'worklet';
  const r = amounts.map((a) => big * Math.sqrt(a / total)), row = r.slice(1).map((v) => Math.max(EMPTY, v));
  let wide = 0;
  for (const v of row) wide += v * 2;
  const gap = Math.min(16, (w - wide) / Math.max(1, row.length - 1)), out = [w / 2, TOP, r[0]!];
  let x = (w - wide - gap * (row.length - 1)) / 2;
  row.forEach((v, i) => { out.push(x + v, ROW, r[i + 1]!); x += v * 2 + gap; });
  return out;
}

/**
 * Split a bill by pouring it. Drag from the bill to a person and hold: it flows for as long as you hold.
 * Lift, and the stream snaps. Pour back, or from one person to another, the same way.
 */
export function PourSplit({ total, shares, step, onChange, format, tone }: { total: number; shares: Share[]; step: number; onChange: (amounts: number[]) => void; format: (n: number) => string; tone: Tone }) {
  const [w, onLayout] = useWide();
  const n = shares.length, big = biggest(w || 350, n), left = total - shares.reduce((a, s) => a + s.amount, 0);
  const amounts = [left, ...shares.map((s) => s.amount)], key = amounts.join();
  const pool = usePool(place(amounts, total, w || 350, big));
  const live = useSharedValue(amounts), base = useSharedValue(amounts);
  const src = useSharedValue(-1), dst = useSharedValue(-1), poured = useSharedValue(0), held = useSharedValue(0), pause = useSharedValue(0);
  const fx = useSharedValue(0), fy = useSharedValue(0), flow = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0);
  useEffect(() => { if (w && src.get() < 0) { live.set(amounts); pool.aim(place(amounts, total, w, big)); } }, [key, w, big, total]);

  const send = useCallback((a: number[]) => onChange(a.slice(1)), [onChange]);
  const engine = useRef<{ setActive: (on: boolean) => void } | null>(null);
  const shut = useCallback(() => engine.current?.setActive(false), []);
  // Runs only while a finger is down.
  const tap = useFrameCallback((f) => {
    const s = src.get(), t = dst.get(), dt = Math.min(40, f.timeSincePreviousFrame ?? 16) / 1000;
    flow.set(flow.get() + ((s < 0 ? 0 : t < 0 ? 0.5 : 1) - flow.get()) * Math.min(1, dt * 14));
    if (s < 0) { if (flow.get() < 0.02) { flow.set(0); scheduleOnRN(shut); } return; }
    if (t < 0) return;
    if (pause.get() > 0) { pause.set(pause.get() - dt); return; }
    held.set(held.get() + dt);
    // Passing over someone on the way to somebody else doesn't give them anything.
    if (held.get() < 0.16) return;
    const was = live.get(), fair = Math.round(total / n / step) * step;
    poured.set(poured.get() + dt * total * (0.07 + Math.min(0.4, held.get() * 0.16)));
    let next = transfer(base.get(), s, t, poured.get(), step);
    // It catches for a moment at a fair share, on either side, so an even split is easy to hit.
    const stopAt = (i: number, up: boolean) => { 'worklet'; return i > 0 && (up ? was[i]! < fair && next[i]! >= fair : was[i]! > fair && next[i]! <= fair); };
    const hit = stopAt(t, true) ? fair - base.get()[t]! : stopAt(s, false) ? base.get()[s]! - fair : -1;
    if (hit >= 0) { poured.set(hit); next = transfer(base.get(), s, t, hit, step); pause.set(0.55); scheduleOnRN(feel.land, true); }
    if (next[t] !== was[t]) {
      if (hit < 0) scheduleOnRN(feel.tick);
      live.set(next); pool.aim(place(next, total, w, big)); scheduleOnRN(send, next);
      if (next[s] === 0) { scheduleOnRN(feel.done); base.set(next); src.set(-1); dst.set(-1); }
    }
  }, false);
  engine.current = tap;
  const start = useCallback(() => { feel.pickUp(); engine.current?.setActive(true); }, []);
  const over_ = (x: number, y: number, slack: number, skip: number) => {
    'worklet';
    const p = pool.now.get();
    for (let i = 0; i <= n; i++) if (i !== skip && (i > 0 || skip > 0) && Math.hypot(x - p[i * 3]!, y - p[i * 3 + 1]!) < Math.max(i ? EMPTY : 40, p[i * 3 + 2]!) + slack) return i;
    return -1;
  };
  const pan = usePanGesture({
    minDistance: 5, shouldCancelWhenOutside: false,
    onBegin: (e) => { 'worklet'; sx.set(e.x); sy.set(e.y); },
    onActivate: (e) => {
      'worklet';
      const x = sx.get(), y = sy.get(), p = pool.now.get();
      let s = -1;
      for (let i = 0; i <= n; i++) if (live.get()[i]! > 0 && Math.hypot(x - p[i * 3]!, y - p[i * 3 + 1]!) < p[i * 3 + 2]! + 14) s = i;
      if (s < 0) return;
      fx.set(e.x); fy.set(e.y); src.set(s); dst.set(-1); base.set(live.get()); poured.set(0); held.set(0); pause.set(0); flow.set(0.3);
      scheduleOnRN(start);
    },
    onUpdate: (e) => {
      'worklet';
      if (src.get() < 0) return;
      fx.set(e.x); fy.set(e.y);
      const t = over_(e.x, e.y, 12, src.get());
      if (t !== dst.get()) { base.set(live.get()); poured.set(step * 0.99); held.set(0); dst.set(t); }
    },
    onFinalize: () => { 'worklet'; src.set(-1); dst.set(-1); },
  });
  const wet = useAnimatedProps(() => {
    const p = pool.now.get(), s = src.get(), t = dst.get(), f = flow.get();
    let d = '';
    for (let i = 0; i <= n; i++) d += drop(p[i * 3]!, p[i * 3 + 1]!, Math.max(0, p[i * 3 + 2]!));
    if (s >= 0) {
      const sr = Math.max(8, p[s * 3 + 2]!), sx = p[s * 3]!, sy = p[s * 3 + 1]!;
      if (t >= 0) { const r = Math.max(14, p[t * 3 + 2]!); d += drop(p[t * 3]!, p[t * 3 + 1]!, r) + neck(sx, sy, sr, p[t * 3]!, p[t * 3 + 1]!, r, 4 + f * 8); }
      else { const far = Math.hypot(fx.get() - sx, fy.get() - sy); d += drop(fx.get(), fy.get(), 17) + neck(sx, sy, sr, fx.get(), fy.get(), 17, Math.max(3.5, 15 - Math.max(0, far - sr) * 0.09)); }
    }
    return { d: d || 'M0 0' };
  });
  const rings = useAnimatedProps(() => { const p = pool.now.get(); let d = ''; for (let i = 1; i <= n; i++) if (p[i * 3 + 2]! < EMPTY - 2) d += drop(p[i * 3]!, p[i * 3 + 1]!, EMPTY - 2); return { d: d || 'M0 0' }; });
  const give = (i: number, up: boolean) => { const chunk = Math.max(step, Math.round(total / 20 / step) * step), a = up ? transfer(amounts, 0, i, chunk, step) : transfer(amounts, i, 0, chunk, step); feel.tick(); onChange(a.slice(1)); };
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={pan}>
        <View style={{ height: H }}>
          {w > 0 && <>
            <Ink w={w} h={H}><APath animatedProps={rings} stroke={tone.ink} strokeWidth={3} strokeDasharray="1 7" strokeLinecap="round" fill="none" /><APath animatedProps={wet} fill={tone.prop} /></Ink>
            <Label i={0} pool={pool.now} r={big * Math.sqrt(left / total)} title={left > 0 ? format(left) : 'All split'} sub={left > 0 ? 'to pour' : ''} bare={left === 0} tone={tone} />
            {shares.map((s, i) => <Label key={s.id} i={i + 1} pool={pool.now} r={big * Math.sqrt(s.amount / total)} title={s.amount ? format(s.amount) : ''} sub={s.name} tone={tone} onGive={(up) => give(i + 1, up)} />)}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
function Label({ i, pool, r, title, sub, bare, tone, onGive }: { i: number; pool: SharedValue<number[]>; r: number; title: string; sub: string; bare?: boolean; tone: Tone; onGive?: (up: boolean) => void }) {
  // Words go inside once there's room for them, and wait underneath until then.
  const fits = r >= 37, c = fits && !bare ? over(tone.prop, tone) : tone.ink, big = Math.max(16, Math.min(34, r * 0.4));
  const at = useAnimatedStyle(() => { const p = pool.get(); return { transform: [{ translateX: p[i * 3]! - 60 }, { translateY: p[i * 3 + 1]! - 60 }] }; });
  return (
    <Animated.View pointerEvents="none" accessible accessibilityRole={onGive ? 'adjustable' : 'text'} accessibilityLabel={sub || 'Bill'} accessibilityValue={{ text: title || 'nothing yet' }} accessibilityActions={onGive ? [{ name: 'increment' }, { name: 'decrement' }] : undefined} onAccessibilityAction={(e) => onGive?.(e.nativeEvent.actionName === 'increment')}
      style={[{ position: 'absolute', left: 0, top: 0, width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }, at]}>
      {bare ? <T s={34} b c={c}>{title}</T> : fits ? <><T s={big} b c={c} lines={1}>{title}</T><T s={15} c={c} lines={1}>{sub}</T></> : <View style={{ position: 'absolute', top: 60 + Math.max(EMPTY, r) + 6, alignItems: 'center' }}><T s={15} b c={c} lines={1}>{sub}</T>{title ? <T s={14} c={c} lines={1}>{title}</T> : null}</View>}
    </Animated.View>
  );
}
