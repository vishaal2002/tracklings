import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { clamp, Ink, over, T, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const TOP = 26, FIRST = 62, STEP = 46;

/**
 * A back button with a memory. Tap to go back one. Pull the thread down and every screen
 * you came through is a bead on it. Let go on the one you want.
 */
export function ThreadBack({ trail, onBack, tone }: { trail: string[]; onBack: (steps: number) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  // Nearest screen first.
  const past = trail.slice(0, -1).reverse(), n = past.length;
  const y = useSharedValue(0), x = useSharedValue(0), seen = useSharedValue(0);
  const [on, setOn] = useState(0), [out, setOut] = useState(false);
  const pick = useCallback((k: number) => { if (k) feel.tick(); setOn(k); }, []);
  const go = useCallback((k: number) => { setOut(false); setOn(0); if (k) { feel.land(false); onBack(k); } }, [onBack]);
  const back = () => { 'worklet'; y.set(withSpring(0, { duration: 420, dampingRatio: 0.62 })); x.set(withSpring(0, { duration: 700, dampingRatio: 0.22 })); };
  const pan = usePanGesture({
    enabled: n > 0, activeOffsetY: 6, failOffsetX: [-30, 30],
    onActivate: () => { 'worklet'; scheduleOnRN(setOut, true); },
    onUpdate: (e) => {
      'worklet';
      const most = FIRST + (n - 1) * STEP + 18, d = Math.max(0, e.translationY);
      y.set(d < most ? d : most + (d - most) * 0.14); x.set(clamp(e.translationX, -20, 90) * 0.5);
      const k = y.get() < FIRST * 0.62 ? 0 : clamp(Math.round((y.get() - FIRST) / STEP) + 1, 1, n);
      if (k !== seen.get()) { seen.set(k); scheduleOnRN(pick, k); }
    },
    onDeactivate: (e) => { 'worklet'; scheduleOnRN(go, e.canceled ? 0 : seen.get()); seen.set(0); back(); },
  });
  const tap = useTapGesture({ enabled: n > 0, onActivate: () => { 'worklet'; y.set(20); back(); scheduleOnRN(go, 1); } });
  const both = useCompetingGestures(pan, tap);
  const thread = useAnimatedProps(() => { const l = Math.max(0, y.get()) + 14, s = x.get(); return { d: `M24 ${TOP}C24 ${TOP + l * 0.4} ${24 + s * 0.4} ${TOP + l * 0.7} ${24 + s} ${TOP + l}` }; });
  // The thread pulls a blind down, so the names never fight with what's on the screen.
  const blind = useAnimatedStyle(() => ({ height: Math.max(0, y.get() - 4) + 0.01, opacity: y.get() > 5 ? 1 : 0 }));
  const ring = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${-x.get() * 0.5}deg` }] }));
  return (
    <View onLayout={onLayout} style={{ height: 76, zIndex: 5 }}>
      {w > 0 && <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w }}>
        <Animated.View style={[{ position: 'absolute', left: -20, right: -20, top: 76, backgroundColor: tone.soft, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }, blind]} />
        {past.map((p, i) => <Bead key={`${i}${p}`} i={i} label={p} y={y} x={x} on={on === i + 1} shown={out} tone={tone} />)}
        <Ink w={140} h={FIRST + n * STEP + 60}><APath animatedProps={thread} stroke={tone.ink} strokeWidth={3} strokeLinecap="round" fill="none" /><Circle cx={24} cy={TOP - 10} r={10} fill={tone.ink} /></Ink>
      </View>}
      <GestureDetector gesture={both}>
        <Animated.View accessible accessibilityRole="button" accessibilityLabel={n ? `Back to ${past[0]}` : 'Nothing to go back to'} accessibilityActions={past.map((p, i) => ({ name: i ? `back${i + 1}` : 'activate', label: `Back to ${p}` }))} onAccessibilityAction={(e) => onBack(e.nativeEvent.actionName === 'activate' ? 1 : Number(e.nativeEvent.actionName.slice(4)))} hitSlop={{ top: 34, left: 10, right: 20, bottom: 14 }}
          style={[{ position: 'absolute', left: 8, top: TOP + 12, width: 32, height: 32, borderRadius: 16, borderWidth: 6, borderColor: n ? tone.ink : tone.soft }, ring]} />
      </GestureDetector>
      <T s={24} b c={tone.ink} lines={1} style={{ position: 'absolute', left: 58, right: 0, top: TOP + 12 }}>{trail[trail.length - 1]}</T>
    </View>
  );
}
function Bead({ i, label, x, y, on, shown, tone }: { i: number; label: string; x: SharedValue<number>; y: SharedValue<number>; on: boolean; shown: boolean; tone: Tone }) {
  const home = FIRST + i * STEP, big = useSharedValue(0), swing = useSharedValue(0);
  useEffect(() => { big.set(withSpring(on ? 1 : 0, { duration: 340, dampingRatio: 0.45 })); }, [on, big]);
  useEffect(() => { if (!shown) swing.set(withDelay(i * 20, withSpring(0))); }, [shown, i, swing]);
  const at = useAnimatedStyle(() => {
    // A bead stays hidden in the reel until enough thread is out for it.
    const l = y.get() + 26, t = clamp((l - home + 4) / 14, 0, 1), d = Math.min(l, home + 12), f = d / Math.max(1, l);
    return { opacity: t, transform: [{ translateX: x.get() * f * f }, { translateY: TOP + d - 14 }, { scale: 0.5 + t * 0.5 }] };
  });
  const tag = useAnimatedStyle(() => ({ transform: [{ scale: 1 + big.get() * 0.18 }, { translateX: big.get() * 8 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 14, top: 0, flexDirection: 'row', alignItems: 'center', height: 32 }, at]}>
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: on ? tone.prop : tone.ink, borderWidth: 4, borderColor: tone.ink }} />
      <Animated.View style={[{ marginLeft: 18, height: 36, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: on ? tone.prop : tone.ink, transformOrigin: '0% 50%' }, tag]}><T s={17} b c={on ? over(tone.prop, tone) : tone.field}>{label}</T></Animated.View>
    </Animated.View>
  );
}
