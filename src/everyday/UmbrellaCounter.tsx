import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Mood } from '../core/types';
import { feel } from '../parts/feel';
import { Kinetic } from '../parts/Kinetic';
import { chance, clamp, Ink, Key, mix, over, useFont, useWide, type Tone } from './base';
import { Head } from './Face';

const APath = Animated.createAnimatedComponent(Path);
const H = 208, SIZE = 46, FLOOR = 198;

/** A people counter you stretch. Pull the umbrella wider and more of them fit out of the rain. */
export function UmbrellaCounter({ count, max, onChange, tone, say }: { count: number; max: number; onChange: (n: number) => void; tone: Tone; say?: (n: number) => string }) {
  const [w, onLayout] = useWide();
  const seat = Math.min(SIZE + 4, (w - 70) / max);
  const half = (n: number) => { 'worklet'; return (n * seat) / 2 + 22; };
  const r = useSharedValue(0), r0 = useSharedValue(0), held = useSharedValue(0), rain = useSharedValue(0), seen = useSharedValue(count);
  const [left, setLeft] = useState(false);
  useEffect(() => { if (w && !held.get()) r.set(withSpring(half(count), { duration: 520, dampingRatio: 0.5 })); seen.set(count); }, [count, w]);
  const set = useCallback((n: number) => { feel.tick(); setLeft(false); onChange(n); }, [onChange]);
  const full = useCallback((on: boolean) => { if (on) feel.land(true); setLeft(on); }, []);
  const pan = usePanGesture({
    activeOffsetX: [-4, 4], failOffsetY: [-14, 14],
    onBegin: () => { 'worklet'; r0.set(r.get()); held.set(1); },
    onUpdate: (e) => {
      'worklet';
      // Both ribs open together, so either side works and the pole stays put.
      const side = e.x - e.translationX > w / 2 ? 1 : -1;
      const want = r0.get() + e.translationX * side, top = half(max);
      r.set(want > top ? top + (want - top) * 0.12 : Math.max(half(1) - 4, want));
      rain.set(rain.get() + Math.abs(e.changeX) * 0.02);
      const n = clamp(Math.round(((Math.min(want, top) - 22) * 2) / seat), 1, max);
      if (n !== seen.get()) { seen.set(n); scheduleOnRN(set, n); } else if (want > top + 14) scheduleOnRN(full, true);
    },
    onFinalize: () => { 'worklet'; held.set(0); r.set(withSpring(half(seen.get()), { duration: 480, dampingRatio: 0.4 })); rain.set(withTiming(rain.get() + 1, { duration: 700 })); },
  });
  const canopy = useAnimatedProps(() => {
    const c = w / 2, q = r.get(), n = 6, top = 34 + (half(max) - q) * 0.06;
    let d = `M${c - q} 108C${c - q * 0.96} ${top - 6} ${c + q * 0.96} ${top - 6} ${c + q} 108`;
    for (let i = n - 1; i >= 0; i--) { const x1 = c - q + (2 * q * i) / n, x0 = x1 + (2 * q) / n; d += `Q${(x0 + x1) / 2} 90 ${x1} 108`; }
    return { d: `${d}Z` };
  });
  const wet = useAnimatedProps(() => {
    const c = w / 2, q = r.get();
    let d = '';
    for (let i = 0; i < 34; i++) {
      const x = 8 + ((i + chance(i, 5) * 0.8) / 34) * (w - 16), off = Math.abs(x - c) / q;
      // Rain lands on the canopy where there is one, and on the ground where there isn't.
      const stop = off < 1 ? 108 - 62 * Math.sqrt(1 - off * off) : FLOOR;
      for (let k = 0; k < 3; k++) { const y = (((k + chance(i, k + 9) * 0.8) / 3 + rain.get() * 0.7) % 1) * FLOOR; if (y + 15 < stop - 6) d += `M${x} ${y}v13`; }
    }
    return { d: d || 'M0 0' };
  });
  const mood: Mood = count >= max ? 'alert' : 'happy';
  const words = left ? `${max} is all that fits` : say ? say(count) : `${count} ${count === 1 ? 'person' : 'people'}`;
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={pan}>
        <View accessible accessibilityRole="adjustable" accessibilityLabel="People" accessibilityValue={{ min: 1, max, now: count }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => set(clamp(count + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 1, max))} style={{ height: H }}>
          {w > 0 && <>
            <Ink w={w} h={H}>
              <APath animatedProps={wet} stroke={tone.ink} strokeWidth={2.6} strokeLinecap="round" />
              <Rect x={w / 2 - 3} y={24} width={6} height={150} rx={3} fill={tone.ink} />
              <APath animatedProps={canopy} fill={tone.prop} />
              <Rect x={0} y={FLOOR} width={w} height={5} rx={2.5} fill={tone.ink} />
            </Ink>
            {Array.from({ length: max }, (_, i) => <Person key={i} i={i} count={count} seat={seat} w={w} mood={mood} tone={tone} />)}
            <Rib side={-1} r={r} w={w} tone={tone} /><Rib side={1} r={r} w={w} tone={tone} />
            {left && <Outside w={w} from={half(max)} tone={tone} />}
          </>}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 14 }}>
        <View style={{ flex: 1 }}><Kinetic text={words} style={[{ fontSize: 26, lineHeight: 32, color: tone.ink }, useFont(true)]} /></View>
        <Key label="Less" quiet tone={tone} onPress={() => count > 1 && set(count - 1)} />
        <Key label="More" tone={tone} onPress={() => (count < max ? set(count + 1) : full(true))} />
      </View>
    </View>
  );
}
function Rib({ side, r, w, tone }: { side: number; r: SharedValue<number>; w: number; tone: Tone }) {
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: w / 2 + side * r.get() - 13 }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 97, width: 26, height: 26, borderRadius: 13, backgroundColor: tone.ink, borderWidth: 6, borderColor: tone.prop }, at]} />;
}
function Person({ i, count, seat, w, mood, tone }: { i: number; count: number; seat: number; w: number; mood: Mood; tone: Tone }) {
  const inside = i < count, side = i % 2 ? 1 : -1;
  const goal = inside ? w / 2 + (i - (count - 1) / 2) * seat : side > 0 ? w + 60 : -60;
  const x = useSharedValue(goal), y = useSharedValue(0);
  useEffect(() => { if (x.get() === goal) return; x.set(withSpring(goal, { duration: inside ? 620 : 520, dampingRatio: inside ? 0.7 : 1 })); y.set(-16); y.set(withSpring(0, { duration: 520, dampingRatio: 0.35 })); }, [goal, inside, x, y]);
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - SIZE / 2 }, { translateY: FLOOR - SIZE + Math.min(0, y.get()) }, { rotate: `${(x.get() - goal) * 0.5}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, at]}><Head size={SIZE} mood={mood} skin={[tone.prop, tone.soft, tone.ink][i % 3]!} ink={over([tone.prop, tone.soft, tone.ink][i % 3]!, tone)} /></Animated.View>;
}
/** One too many. They get as close as they can. */
function Outside({ w, from, tone }: { w: number; from: number; tone: Tone }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withSpring(1, { duration: 700, dampingRatio: 0.55 })); }, [t]);
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: mix(w + 60, Math.min(w - SIZE + 12, w / 2 + from - 8), t.get()) }, { rotate: `${(1 - t.get()) * 120 - 10}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: FLOOR - SIZE }, at]}><Head size={SIZE} mood="worried" skin={tone.prop} ink={over(tone.prop, tone)} /></Animated.View>;
}
