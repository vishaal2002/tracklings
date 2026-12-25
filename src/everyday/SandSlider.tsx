import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { chance, clamp, Ink, T, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const BASE = 168, PEAK = 138, GRAINS = 26;

/**
 * For answers people don't know exactly. Slide the heap to choose a value, push it flat to say "roughly".
 * The amount of sand never changes, so a vague answer is wide and low, and a sure one is tall and narrow.
 */
export function SandSlider({ value, spread, min, max, maxSpread, onChange, say, tone }: {
  value: number; spread: number; min: number; max: number; maxSpread: number; onChange: (value: number, spread: number) => void; say: (value: number, spread: number) => string; tone: Tone;
}) {
  const [w, onLayout] = useWide();
  const pad = 22, unit = (w - pad * 2) / (max - min);
  const x = useSharedValue(0), s = useSharedValue(spread), x0 = useSharedValue(0), s0 = useSharedValue(0), held = useSharedValue(0);
  const seen = useSharedValue(value * 1000 + spread);
  useEffect(() => { if (w && !held.get()) { x.set(withSpring(pad + (value - min) * unit, { duration: 420, dampingRatio: 0.8 })); s.set(withSpring(spread, { duration: 420, dampingRatio: 0.8 })); } }, [value, spread, min, unit, w, x, s, held]);
  const send = useCallback((v: number, k: number) => { feel.tick(); onChange(v, k); }, [onChange]);
  const pan = usePanGesture({
    minDistance: 3,
    onBegin: () => { 'worklet'; x0.set(x.get()); s0.set(s.get()); held.set(1); },
    onUpdate: (e) => {
      'worklet';
      x.set(clamp(x0.get() + e.translationX, pad, w - pad));
      s.set(clamp(s0.get() + (e.translationY / 90) * maxSpread, 0, maxSpread));
      const v = Math.round((x.get() - pad) / unit) + min, k = Math.round(s.get());
      if (v * 1000 + k !== seen.get()) { seen.set(v * 1000 + k); scheduleOnRN(send, v, k); }
    },
    onFinalize: () => { 'worklet'; held.set(0); x.set(withSpring(pad + Math.round((x.get() - pad) / unit) * unit, { duration: 320 })); s.set(withSpring(Math.round(s.get()), { duration: 420, dampingRatio: 0.6 })); },
  });
  const sigma = useDerivedValue(() => 13 + s.get() * unit * 0.62);
  const heap = useAnimatedProps(() => {
    if (!w) return { d: 'M0 0' };
    const g = sigma.get(), h = Math.max(9, (PEAK * 13) / g), c = x.get();
    let d = `M0 ${BASE}`;
    for (let i = 0; i <= 56; i++) {
      const px = (w * i) / 56 + (c % (w / 56)), z = (px - c) / g;
      d += `L${px.toFixed(1)} ${(BASE - h * Math.exp(-0.62 * Math.pow(Math.abs(z), 1.55))).toFixed(1)}`;
    }
    return { d: `${d}L${w} ${BASE}Z` };
  });
  const words = say(value, spread);
  return (
    <View onLayout={onLayout}>
      <T s={38} b c={tone.ink} style={{ letterSpacing: -0.6 }}>{words}</T>
      <GestureDetector gesture={pan}>
        <View accessible accessibilityRole="adjustable" accessibilityValue={{ text: words }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'vaguer', label: 'Less sure' }, { name: 'surer', label: 'More sure' }]}
          onAccessibilityAction={(e) => { const a = e.nativeEvent.actionName; onChange(clamp(value + (a === 'increment' ? 1 : a === 'decrement' ? -1 : 0), min, max), clamp(spread + (a === 'vaguer' ? 1 : a === 'surer' ? -1 : 0), 0, maxSpread)); }}
          style={{ height: BASE + 40, overflow: 'hidden' }}>
          {w > 0 && <>
            <Ink w={w} h={BASE + 40}>
              <APath animatedProps={heap} fill={tone.prop} />
              <Rect x={0} y={BASE} width={w} height={5} rx={2.5} fill={tone.ink} />
              {Array.from({ length: max - min + 1 }, (_, i) => <Rect key={i} x={pad + i * unit - 1.5} y={BASE + 5} width={3} height={i % 5 === 0 ? 11 : 5} fill={tone.ink} />)}
            </Ink>
            {Array.from({ length: GRAINS }, (_, i) => <Grain key={i} i={i} x={x} g={sigma} color={tone.prop} />)}
            {[min, Math.round((min + max) / 2), max].map((n) => <T key={n} s={14} c={tone.ink} style={{ position: 'absolute', top: BASE + 18, left: pad + (n - min) * unit - 20, width: 40, textAlign: 'center' }}>{n}</T>)}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
/** Loose grains at the edge of the heap. They roll further out as it flattens. */
function Grain({ i, x, g, color }: { i: number; x: SharedValue<number>; g: SharedValue<number>; color: string }) {
  const side = i % 2 ? 1 : -1, far = 1.7 + chance(i, 3) * 1.5, size = 3 + chance(i, 7) * 3.5, lift = chance(i, 11);
  const at = useAnimatedStyle(() => {
    const h = (PEAK * 13) / g.get();
    return { transform: [{ translateX: x.get() + side * far * g.get() - size / 2 }, { translateY: BASE - size - h * Math.exp(-0.5 * far * far) - lift * lift * Math.min(10, h * 0.1) }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size, backgroundColor: color }, at]} />;
}
