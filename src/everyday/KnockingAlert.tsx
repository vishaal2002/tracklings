import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { clamp, Ink, over, T, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const WALL = 26;
export type Urgency = 'whenever' | 'soon' | 'now';
/** How each one knocks: strength, knocks per round, gap between rounds. Three rounds, then it stops. */
export const KNOCK = { whenever: { force: 0.4, times: 2, gap: 5200 }, soon: { force: 0.7, times: 3, gap: 3400 }, now: { force: 1, times: 5, gap: 1900 } } as const;

/**
 * An alert that knocks instead of barging in. The wall bulges, softly or hard, depending on how urgent it is.
 * Sits over the top of its parent. Pull it down to open. Ignore it and it leaves a note under the door.
 */
export function KnockingAlert({ from, urgency, height = 150, open, onOpen, onClose, tone, children }: { from: string; urgency: Urgency; height?: number; open: boolean; onOpen: () => void; onClose: () => void; tone: Tone; children: ReactNode }) {
  const [w, onLayout] = useWide();
  const reduced = useReducedMotion(), k = KNOCK[urgency];
  const push = useSharedValue(0), at = useSharedValue(0.5), y = useSharedValue(0), y0 = useSharedValue(0);
  const [left, setLeft] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    if (open) { setLeft(false); return; }
    setLeft(false);
    if (reduced) { setLeft(true); return; }
    const pace = 200 - k.force * 70;
    for (let r = 0; r < 3; r++) for (let i = 0; i < k.times; i++) timers.current.push(setTimeout(() => {
      push.set(withSequence(withTiming(k.force, { duration: 45 }), withSpring(0, { duration: 260, dampingRatio: 0.45 })));
      if (urgency === 'whenever') feel.pickUp(); else feel.land(urgency === 'now');
    }, 500 + r * k.gap + i * pace));
    timers.current.push(setTimeout(() => setLeft(true), 500 + 3 * k.gap));
    return () => timers.current.forEach(clearTimeout);
  }, [open, urgency, k, reduced, push]);
  useEffect(() => { y.set(withSpring(open ? height : 0, { duration: 560, dampingRatio: open ? 0.6 : 1 })); }, [open, height, y]);
  const pan = usePanGesture({
    activeOffsetY: [-6, 6], failOffsetX: [-24, 24],
    onActivate: () => { 'worklet'; y0.set(y.get()); },
    onUpdate: (e) => { 'worklet'; const d = y0.get() + e.translationY; at.set(clamp(e.x / Math.max(1, w), 0.15, 0.85)); y.set(d > height ? height + (d - height) * 0.2 : Math.max(0, d)); },
    onDeactivate: (e) => {
      'worklet';
      const to = y.get() + e.velocityY * 0.1 > height * 0.45;
      y.set(withSpring(to ? height : 0, { duration: 460, dampingRatio: to ? 0.55 : 1 })); at.set(withTiming(0.5, { duration: 200 }));
      if (to !== open) scheduleOnRN(to ? onOpen : onClose);
    },
  });
  const tap = useTapGesture({ onActivate: () => { 'worklet'; scheduleOnRN(open ? onClose : onOpen); } });
  const both = useCompetingGestures(pan, tap);
  const wall = useAnimatedProps(() => {
    const c = w * at.get(), d = WALL + y.get(), pull = y.get() > 2 && y.get() < height - 2 ? Math.min(16, y.get() * 0.3) * (1 - y.get() / height) : 0, b = push.get() * 40 + pull, s = 46 + pull * 3;
    return { d: `M0 0H${w}V${d}H${c + s * 1.9}C${c + s} ${d} ${c + s * 0.7} ${d + b} ${c} ${d + b}S${c - s} ${d} ${c - s * 1.9} ${d}H0Z` };
  });
  const inside = useAnimatedStyle(() => ({ opacity: clamp((y.get() - height * 0.35) / (height * 0.4), 0, 1), transform: [{ translateY: y.get() - height }] }));
  const slip = useSharedValue(0);
  useEffect(() => { slip.set(withSpring(left && !open ? 1 : 0, { duration: 520, dampingRatio: 0.6 })); }, [left, open, slip]);
  const note = useAnimatedStyle(() => ({ transform: [{ translateY: WALL - 44 + slip.get() * 42 + y.get() }, { rotate: `${slip.get() * -2}deg` }] }));
  return (
    <GestureDetector gesture={both}>
      <View onLayout={onLayout} accessible accessibilityRole="button" accessibilityLiveRegion={urgency === 'now' ? 'assertive' : 'polite'} accessibilityLabel={open ? 'Close message' : `${from} is knocking, ${urgency === 'now' ? 'urgent' : urgency}`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={open ? onClose : onOpen} style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 20, height: open ? height + WALL + 24 : WALL + 40 }}>
        {w > 0 && <>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: height + WALL + 60, overflow: 'hidden' }}><Animated.View style={[{ position: 'absolute', right: 24, top: 0, height: 44, borderRadius: 6, backgroundColor: tone.prop, paddingHorizontal: 14, justifyContent: 'flex-end', paddingBottom: 9 }, note]}><T s={15} b c={over(tone.prop, tone)}>{from} came by</T></Animated.View></View>
          <Ink w={w} h={height + WALL + 60}><APath animatedProps={wall} fill={tone.ink} /></Ink>
          <Animated.View pointerEvents={open ? 'box-none' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, top: 0, height, paddingHorizontal: 22, justifyContent: 'center' }, inside]}>{children}</Animated.View>
        </>}
      </View>
    </GestureDetector>
  );
}
