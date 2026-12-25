import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Digits } from '../parts/Digits';
import { clamp, Ink, T, useFont, useWide, type Tone } from './base';
import { knocks } from './logic';

const APath = Animated.createAnimatedComponent(Path);
const PITCH = 17, H = 128;


/**
 * A number you can set without looking. Every step has a tooth, fives stand taller, tens taller still,
 * and each kind has its own buzz. Tap it and it knocks the number back to you.
 */
export function FeelPicker({ value, min, max, unit, hidden, onChange, tone }: { value: number; min: number; max: number; unit: string; hidden?: boolean; onChange: (n: number) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const at = useSharedValue(value), start = useSharedValue(0), seen = useSharedValue(value), held = useSharedValue(0), press = useSharedValue(0), pulse = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const hush = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => hush, [hush]);
  useEffect(() => { if (!held.get()) { at.set(withSpring(value, { duration: 380, dampingRatio: 0.8 })); seen.set(value); } }, [value, at, seen, held]);
  const step = useCallback((n: number) => { if (n % 10 === 0) feel.land(true); else if (n % 5 === 0) feel.land(false); else feel.tick(); onChange(n); }, [onChange]);
  const read = useCallback(() => {
    hush();
    let t = 0;
    knocks(value).forEach((k, i, all) => {
      if (i && all[i - 1] !== k) t += 260;
      timers.current.push(setTimeout(() => { if (k === 'ten') feel.land(true); else feel.tick(); pulse.set(k === 'ten' ? 1 : 0.45); pulse.set(withSpring(0, { duration: 200, dampingRatio: 0.7 })); }, t));
      t += k === 'ten' ? 280 : 170;
    });
  }, [value, hush, pulse]);
  const pan = usePanGesture({
    activeOffsetX: [-4, 4], failOffsetY: [-14, 14],
    onBegin: () => { 'worklet'; press.set(withSpring(1, { duration: 240, dampingRatio: 0.8 })); },
    onActivate: () => { 'worklet'; start.set(at.get()); held.set(1); scheduleOnRN(hush); },
    onUpdate: (e) => {
      'worklet';
      const v = start.get() - e.translationX / PITCH;
      at.set(v < min ? min + (v - min) * 0.2 : v > max ? max + (v - max) * 0.2 : v);
      const n = clamp(Math.round(v), min, max);
      if (n !== seen.get()) { seen.set(n); scheduleOnRN(step, n); }
    },
    onDeactivate: () => { 'worklet'; at.set(withSpring(seen.get(), { duration: 260, dampingRatio: 0.55 })); },
    onFinalize: () => { 'worklet'; held.set(0); press.set(withSpring(0, { duration: 420, dampingRatio: 0.5 })); },
  });
  const tap = useTapGesture({ onActivate: () => { 'worklet'; scheduleOnRN(read); } });
  const both = useCompetingGestures(pan, tap);
  const teeth = useAnimatedProps(() => {
    const c = w / 2, v = at.get(), from = Math.max(min, Math.floor(v - c / PITCH) - 1), to = Math.min(max, Math.ceil(v + c / PITCH) + 1);
    let d = `M-60 ${H + 10}V${H - 34}`;
    for (let n = from; n <= to; n++) {
      const x = c + (n - v) * PITCH, tall = n % 10 === 0 ? 62 : n % 5 === 0 ? 38 : 18, near = Math.exp(-((x - c) ** 2) / 900);
      // The comb bends under the thumb, and jumps when it knocks a number back.
      const base = H - 34 + near * (press.get() * 13 + pulse.get() * 16), top = base - tall * (1 - near * 0.12 * press.get());
      d += `L${x - 6} ${base}L${x - 4} ${top + 4}Q${x - 4} ${top} ${x} ${top}T${x + 4} ${top + 4}L${x + 6} ${base}`;
    }
    return { d: `${d}L${w + 60} ${H - 34}V${H + 10}Z` };
  });
  const bold = useFont(true);
  return (
    <View onLayout={onLayout}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, height: 66 }}>
        {hidden ? <T s={40} b c={tone.ink}>Hidden</T> : <><Digits value={String(value)} size={58} color={tone.ink} fontFamily={bold.fontFamily} /><T s={20} c={tone.ink}>{unit}</T></>}
      </View>
      <GestureDetector gesture={both}>
        <View accessible accessibilityRole="adjustable" accessibilityLabel={unit} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(clamp(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1), min, max))} style={{ height: H, marginHorizontal: -20, overflow: 'hidden' }}>
          {w > 0 && <View style={{ position: 'absolute', left: 20, right: 20, top: 0, bottom: 0 }}><Ink w={w + 40} h={H} style={{ left: -20 }}><APath animatedProps={teeth} fill={tone.prop} x={20} /><Rect x={w / 2 + 18} y={0} width={4} height={24} rx={2} fill={tone.ink} /></Ink></View>}
        </View>
      </GestureDetector>
    </View>
  );
}
