import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, LinearTransition, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { chance, clamp, Ink, Key, T, useWide, type Tone } from './base';

export type Grain = { id: string; label: string };
const BOX = 214;

/** Filter by sifting. Choose what matters, then shake the phone or the sieve. The rest falls through. */
export function SieveFilter({ items, keep, onSifted, tone }: { items: Grain[]; keep: string[]; onSifted?: (ids: string[]) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const [out, setOut] = useState<string[]>([]);
  const x = useSharedValue(0), shaken = useSharedValue(0);
  const want = useMemo(() => new Set(keep), [keep]);
  const inside = items.filter((i) => !out.includes(i.id));
  const loose = inside.filter((i) => !want.has(i.id));
  const pending = loose.length > 0;
  // Loosening a filter puts things back without any shaking.
  useEffect(() => { setOut((o) => { const n = o.filter((id) => !want.has(id)); return n.length === o.length ? o : n; }); shaken.set(0); }, [want, shaken]);
  useEffect(() => { if (!pending) onSifted?.(inside.map((i) => i.id)); }, [pending, inside.length]);
  const drop = useCallback((id: string) => { feel.tick(); setTimeout(() => setOut((o) => (o.includes(id) ? o : [...o, id])), 430); }, []);
  const pan = usePanGesture({
    activeOffsetX: [-6, 6], failOffsetY: [-14, 14],
    onUpdate: (e) => { 'worklet'; x.set(clamp(e.translationX * 0.6, -34, 34)); shaken.set(shaken.get() + Math.abs(e.changeX)); },
    onFinalize: () => { 'worklet'; x.set(withSpring(0, { duration: 420, dampingRatio: 0.35 })); },
  });
  const sway = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { rotate: `${x.get() * 0.06}deg` }] }));
  const mesh = useMemo(() => { let d = ''; for (let i = 14; i < w - 6; i += 19) d += `M${i} ${BOX - 5}h9`; return d; }, [w]);
  return (
    <View onLayout={onLayout}>
      {pending && <Shaker shaken={shaken} x={x} />}
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ minHeight: BOX + 40 }, sway]}>
          {w > 0 && <Ink w={w} h={BOX + 6}><Path d={`M5 6V${BOX - 5}M${w - 5} 6V${BOX - 5}`} stroke={tone.ink} strokeWidth={10} strokeLinecap="round" /><Path d={mesh} stroke={tone.ink} strokeWidth={7} strokeLinecap="round" /></Ink>}
          <View style={{ height: BOX - 12, paddingHorizontal: 18, flexDirection: 'row', flexWrap: 'wrap-reverse', alignContent: 'flex-start', gap: 7 }}>
            {inside.map((g) => <Pebble key={g.id} g={g} i={items.indexOf(g)} loose={!want.has(g.id)} shaken={shaken} x={x} onDrop={drop} tone={tone} />)}
          </View>
        </Animated.View>
      </GestureDetector>
      <Key tone={tone} quiet={!pending} label={pending ? `Sift out ${loose.length}` : `${inside.length} left`} onPress={() => shaken.set(withTiming(shaken.get() + 900, { duration: 700 }))} />
    </View>
  );
}
/** Listens to the accelerometer only while there is something to sift. */
function Shaker({ shaken, x }: { shaken: SharedValue<number>; x: SharedValue<number> }) {
  const a = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 33 });
  useAnimatedReaction(() => a.sensor.get().x, (g) => { if (Math.abs(g) > 5) { shaken.set(shaken.get() + Math.abs(g) * 3); x.set(withSpring(clamp(-g * 2, -26, 26), { duration: 120 })); x.set(withSpring(0, { duration: 420, dampingRatio: 0.35 })); } });
  return null;
}
function Pebble({ g, i, loose, shaken, x, onDrop, tone }: { g: Grain; i: number; loose: boolean; shaken: SharedValue<number>; x: SharedValue<number>; onDrop: (id: string) => void; tone: Tone }) {
  const y = useSharedValue(-BOX), turn = useSharedValue(0), small = useSharedValue(0), gone = useSharedValue(0);
  const at = 90 + chance(i, 6) * 400;
  useEffect(() => { y.set(withSpring(0, { duration: 560 + chance(i, 2) * 260, dampingRatio: 0.55 })); }, [y, i]);
  useEffect(() => { small.set(withSpring(loose ? 1 : 0, { duration: 380, dampingRatio: 0.6 })); }, [loose, small]);
  useAnimatedReaction(() => loose && shaken.get() > at, (now, was) => {
    if (now && !was && !gone.get()) { gone.set(1); turn.set(withTiming((chance(i, 9) - 0.5) * 160, { duration: 430 })); y.set(withTiming(BOX + 120, { duration: 430, easing: Easing.in(Easing.quad) })); scheduleOnRN(onDrop, g.id); }
  });
  const rattle = useDerivedValue(() => (gone.get() ? 0 : -x.get() * (0.18 + chance(i, 3) * 0.35)));
  const at2 = useAnimatedStyle(() => ({ transform: [{ translateX: rattle.get() }, { translateY: y.get() - Math.abs(rattle.get()) * 0.35 }, { rotate: `${turn.get() + rattle.get() * 0.8}deg` }, { scale: 1 - small.get() * 0.16 }] }));
  return (
    <Animated.View layout={LinearTransition.springify().duration(460).dampingRatio(0.7)}>
      <Animated.View accessible accessibilityLabel={`${g.label}${loose ? ', will be filtered out' : ''}`} style={[{ height: 40, borderRadius: 20, paddingHorizontal: 15, justifyContent: 'center', borderWidth: 3, borderColor: tone.ink, backgroundColor: loose ? tone.field : tone.ink }, at2]}><T s={16} b c={loose ? tone.ink : tone.field}>{g.label}</T></Animated.View>
    </Animated.View>
  );
}
