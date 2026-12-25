import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Ink, useWide, type Tone } from './base';
import { strands } from './logic';

const APath = Animated.createAnimatedComponent(Path);
const breakAt = (i: number) => { 'worklet'; return 44 + i * 20; };

/** Swipe to delete, but it holds on harder the more you'd lose. Let go early and it sticks back down. */
export function ReluctantDelete({ losing, what, height = 84, onDelete, tone, children }: { losing: number; what: string; height?: number; onDelete: () => void; tone: Tone; children: ReactNode }) {
  const [w, onLayout] = useWide();
  const n = strands(losing);
  const x = useSharedValue(0), snapped = useSharedValue(0);
  const snap = useCallback((last: boolean) => (last ? feel.done() : feel.land(true)), []);
  const pan = usePanGesture({
    activeOffsetX: [-8, 10000], failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      let pull = Math.max(0, -e.translationX - 8), at = 0;
      if (snapped.get() >= n) { x.set(Math.max(x.get(), breakAt(n - 1) + pull * 0.4)); return; }
      // Each strand that goes makes the next stretch easier.
      for (let i = 0; i < n; i++) {
        const ease = 1 / (1 + (n - i) * 0.2), span = breakAt(i) - at;
        if (pull * ease < span) { at += pull * ease; pull = 0; break; }
        at += span; pull -= span / ease;
        if (snapped.get() < i + 1) { snapped.set(i + 1); scheduleOnRN(snap, i === n - 1); }
      }
      x.set(at + pull);
    },
    onDeactivate: (e) => {
      'worklet';
      if (snapped.get() >= n && !e.canceled) x.set(withTiming(w + 40, { duration: 240 }, (ok) => { if (ok) scheduleOnRN(onDelete); }));
      else { snapped.set(0); x.set(withSpring(0, { duration: 460, dampingRatio: 0.42 })); }
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -x.get() }, { rotate: `${snapped.get() >= n ? -Math.min(4, x.get() * 0.02) : 0}deg` }] }));
  // The words stay where you can read them while the row peels away underneath.
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(90, x.get()) * 0.82 }] }));
  return (
    <View onLayout={onLayout} style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: tone.soft }}>
      {w > 0 && <Ink w={w} h={height}>{Array.from({ length: n }, (_, i) => <Strand key={i} i={i} n={n} x={x} snapped={snapped} w={w} h={height} color={tone.ink} />)}</Ink>}
      <GestureDetector gesture={pan}>
        <Animated.View accessible accessibilityHint={`Deleting removes ${what}`} accessibilityActions={[{ name: 'delete', label: 'Delete' }]} onAccessibilityAction={onDelete} style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, right: 13, borderTopLeftRadius: 20, borderBottomLeftRadius: 20,  backgroundColor: tone.ink, justifyContent: 'center', paddingHorizontal: 20 }, slide]}><Animated.View style={words}>{children}</Animated.View></Animated.View>
      </GestureDetector>
      <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 14, backgroundColor: tone.ink }} />
    </View>
  );
}
function Strand({ i, n, x, snapped, w, h, color }: { i: number; n: number; x: SharedValue<number>; snapped: SharedValue<number>; w: number; h: number; color: string }) {
  // Middle strands last longest.
  const order = [0, 5, 1, 4, 2, 3].filter((k) => k < n), y = ((order[i]! + 0.5) / n) * h, root = Math.min(20, h / n / 2);
  const goo = useAnimatedProps(() => {
    const l = w - 15 - x.get(), r = w - 13, len = r - l, m = (l + r) / 2, sag = Math.min(9, len * 0.06);
    if (i < snapped.get()) {
      const back = Math.max(4, 34 - (x.get() - breakAt(i)) * 0.5);
      return { d: `M${l} ${y - root * 0.8}Q${l + 3} ${y} ${l + back} ${y}Q${l + 3} ${y} ${l} ${y + root * 0.8}ZM${r} ${y - root * 0.8}Q${r - 3} ${y} ${r - back} ${y}Q${r - 3} ${y} ${r} ${y + root * 0.8}Z` };
    }
    const thin = Math.max(2 + i * 0.35, root * Math.exp(-len / (13 + i * 4)));
    return { d: `M${l} ${y - root}C${l + len * 0.22} ${y - thin} ${m} ${y - thin + sag} ${m} ${y - thin + sag}S${r - len * 0.22} ${y - thin} ${r} ${y - root}V${y + root}C${r - len * 0.22} ${y + thin} ${m} ${y + thin + sag} ${m} ${y + thin + sag}S${l + len * 0.22} ${y + thin} ${l} ${y + root}Z` };
  });
  return <APath animatedProps={goo} fill={color} />;
}
