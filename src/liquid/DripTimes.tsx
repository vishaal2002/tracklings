import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { G, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { clamp, Ink, T, useWide, type Tone } from '../everyday/base';
import { feel } from '../parts/feel';
import { clock, spread } from './logic';
import { drop, neck, skin, usePool } from './pool';

const APath = Animated.createAnimatedComponent(Path);
const SPOUT = 104, LINE = 232, H = 296, TURN = 44;

/**
 * How often, set by a tap. Turn it and a drop swells, falls, and becomes one more time in the day.
 * Slide a drop to move that time. Push it into another to have one fewer.
 */
export function DripTimes({ times, from, to, max, snap = 15, onChange, tone }: { times: number[]; /** Minutes since midnight */ from: number; to: number; max: number; snap?: number; onChange: (t: number[]) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const n = times.length, R = Math.min(21, (w || 350) / max / 2 - 1), key = times.join(), px = (w - R * 2) / (to - from), X = (m: number) => R + (m - from) * px;
  const spots = times.flatMap((t) => [X(t), R]);
  const pool = usePool(spots, { stiff: 180, damp: 14 });
  const turn = useSharedValue(0), swell = useSharedValue(0), fall = useSharedValue(0), hand = useSharedValue(-1), mode = useSharedValue(0), told = useSharedValue(0), base = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0);
  const birth = useRef(false), busy = useRef(false), queue = useRef(0);
  useEffect(() => {
    if (!w) return;
    const was = pool.now.get(), had = was.length / 2;
    if (n > had) {
      // The new one arrives under the tap. Everyone shuffles over to make room.
      const spare = times.map((t) => X(t)); let slot = 0, best = 1e9; spare.forEach((x, i) => { const d = Math.abs(x - w / 2); if (d < best) { best = d; slot = i; } });
      const p: number[] = []; let k = 0;
      for (let i = 0; i < n; i++) { if (birth.current && i === slot) p.push(w / 2, 5); else { p.push(was[Math.min(k, had - 1) * 2] ?? w / 2, R); k++; } }
      pool.seat(p, spots);
    } else if (n < had) {
      // Everyone carries on from the drop nearest to where they're going, so only the merged one disappears.
      const p = times.flatMap((t) => { let x = X(t), best = 1e9; for (let i = 0; i < had; i++) { const d = Math.abs(was[i * 2]! - X(t)); if (d < best) { best = d; x = was[i * 2]!; } } return [x, R]; });
      pool.seat(p, spots);
    } else pool.aim(spots);
    birth.current = false;
  }, [key, w]);
  const landed = useCallback(() => { feel.land(true); busy.current = false; birth.current = true; if (n < max) onChange(spread(n + 1, from, to, snap)); }, [n, max, from, to, snap, onChange]);
  const more = useCallback(() => { if (busy.current) { queue.current = Math.min(queue.current + 1, max - n - 1); return; } if (n >= max) { feel.land(false); return; } busy.current = true; feel.tick(); fall.set(0.001); fall.set(withTiming(1, { duration: 360, easing: Easing.in(Easing.quad) }, () => { fall.set(0); scheduleOnRN(landed); })); }, [n, max, fall, landed]);
  // Turn it quickly and the drops queue up behind each other.
  useEffect(() => { if (queue.current > 0 && !busy.current) { queue.current--; more(); } }, [n, more]);
  const less = useCallback(() => { queue.current = 0; if (n <= 1) { feel.land(false); return; } feel.pickUp(); onChange(spread(n - 1, from, to, snap)); }, [n, from, to, snap, onChange]);
  const move = useCallback((i: number, t: number) => { feel.tick(); onChange(times.map((v, k) => (k === i ? t : v))); }, [times, onChange]);
  const settle = useCallback(() => { const s = [...times].sort((a, b) => a - b), out = s.filter((t, i) => i === 0 || (t - s[i - 1]!) * px > R * 1.7); if (out.length < n) feel.land(true); if (out.join() !== key) onChange(out); }, [times, px, R, n, key, onChange]);
  const pan = usePanGesture({
    activeOffsetX: [-5, 5], failOffsetY: [-16, 16],
    onBegin: (e) => { 'worklet'; sx.set(e.x); sy.set(e.y); },
    onActivate: () => {
      'worklet';
      const x = sx.get(), y = sy.get();
      told.set(0); base.set(turn.get()); mode.set(y < SPOUT + 40 ? 1 : 0); hand.set(-1);
      if (mode.get()) return;
      const p = pool.now.get(); let best = R + 12;
      for (let i = 0; i * 2 < p.length; i++) { const d = Math.abs(x - p[i * 2]!); if (d < best) { best = d; hand.set(i); } }
      if (hand.get() >= 0) { mode.set(2); pool.grip(hand.get() * 2, hand.get() * 2 + 1); scheduleOnRN(feel.pickUp); }
    },
    onUpdate: (e) => {
      'worklet';
      if (mode.get() === 1) {
        const v = e.translationX / TURN, k = Math.trunc(v);
        turn.set(base.get() + e.translationX); swell.set(Math.max(0, v - Math.floor(v)) * (v > 0 ? 1 : 0));
        if (k > told.get()) { told.set(k); swell.set(0); scheduleOnRN(more); } else if (k < told.get()) { told.set(k); scheduleOnRN(less); }
      } else if (mode.get() === 2) {
        const i = hand.get(), t = clamp(Math.round((from + (e.x - R) / px) / snap) * snap, from, to), g = pool.goal.get().slice();
        g[i * 2] = clamp(e.x, R, w - R); pool.aim(g);
        if (t !== told.get()) { told.set(t); scheduleOnRN(move, i, t); }
      }
    },
    onFinalize: () => { 'worklet'; if (mode.get() === 2) scheduleOnRN(settle); mode.set(0); hand.set(-1); pool.grip(-1, -1); swell.set(withSpring(0, { duration: 500, dampingRatio: 0.5 })); },
  });
  const c = w / 2;
  const wet = useAnimatedProps(() => {
    const p = pool.now.get(), s = swell.get(), f = fall.get();
    let d = '';
    for (let i = 0; i * 2 < p.length; i++) {
      const x = p[i * 2]!, r = Math.max(0, p[i * 2 + 1]!);
      // Wide and low while it's landing, round once it has settled.
      const flat = Math.max(0, 1 - r / R) * 0.6;
      d += drop(x, LINE - r * (1 - flat), r * (1 + flat), r * (1 - flat));
      for (let j = i + 1; j * 2 < p.length; j++) { const q = p[j * 2]!, u = Math.max(0, p[j * 2 + 1]!), k = Math.abs(q - x); if (k < R * 2) d += neck(x, LINE - r, r, q, LINE - u, u, skin(k, r, u, R * 0.5) * 0.9); }
    }
    if (s > 0.02 && !f) { const r = 5 + s * 9, y = SPOUT + s * 24; d += drop(c, y, r, r * 1.08) + neck(c, SPOUT - 6, 11, c, y, r, 9 - s * 5.5); }
    if (f) { const y = SPOUT + 24 + (LINE - 14 - SPOUT - 24) * f, st = 1 + f * 0.25; d += drop(c, y, 13 / st, 13 * st); }
    return { d: d || 'M0 0' };
  });
  // Seen from the front, a turning handle gets shorter and longer.
  const wheel = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.3 + 0.7 * Math.abs(Math.cos((turn.get() / TURN) * Math.PI * 0.5)) }] }));
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={pan}>
        <View style={{ height: H }}>
          {w > 0 && <>
            <Ink w={w + 20} h={H} style={{ left: -20 }}><G x={20}>
              <APath animatedProps={wet} fill={tone.prop} />
              <Path d={`M-20 44H${c - 14}Q${c + 22} 44 ${c + 22} 78V${SPOUT - 4}H${c - 22}V84Q${c - 22} 80 ${c - 28} 80H-20Z`} fill={tone.ink} /><Rect x={c - 27} y={SPOUT - 10} width={54} height={11} rx={5} fill={tone.ink} /><Rect x={c - 6} y={18} width={12} height={30} fill={tone.ink} />
              <Rect x={0} y={LINE} width={w} height={5} rx={2.5} fill={tone.ink} />
            </G></Ink>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: c - 46, top: 6, width: 92, height: 20, borderRadius: 10, backgroundColor: tone.prop }, wheel]} />
            <View pointerEvents="none" accessible accessibilityRole="adjustable" accessibilityLabel="Times a day" accessibilityValue={{ min: 1, max, now: n }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? onChange(spread(Math.min(max, n + 1), from, to, snap)) : less())} style={{ position: 'absolute', left: c - 60, top: 0, width: 120, height: SPOUT }} />
            {times.map((t, i) => <Time key={i} i={i} pool={pool.now} text={clock(t)} small={R < 23} low={(times[i]! - (times[i - 1] ?? -1e4)) * px < 58 ? i % 2 === 1 : n > 5 && i % 2 === 1} onStep={(s) => move(i, clamp(t + s * snap, from, to))} tone={tone} />)}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
function Time({ i, pool, text, small, low, onStep, tone }: { i: number; pool: SharedValue<number[]>; text: string; small: boolean; low: boolean; onStep: (s: number) => void; tone: Tone }) {
  const at = useAnimatedStyle(() => ({ opacity: pool.get()[i * 2] === undefined ? 0 : 1, transform: [{ translateX: (pool.get()[i * 2] ?? 0) - 32 }] }));
  return <Animated.View pointerEvents="none" accessible accessibilityRole="adjustable" accessibilityLabel={text} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={[{ position: 'absolute', left: 0, top: LINE + (low ? 30 : 11), width: 64, alignItems: 'center' }, at]}><T s={small ? 14 : 15} b c={tone.ink} lines={1}>{text}</T></Animated.View>;
}
