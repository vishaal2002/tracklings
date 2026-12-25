import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { chance, Ink, over, T, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
export type Pocketed = { id: string; label: string; color?: string };
type Ctx = {
  things: Pocketed[]; stash: (t: Pocketed) => void; take: (id: string) => Pocketed | undefined; empty: () => void;
  mouth: { current: { x: number; y: number; w: number } }; open: SharedValue<number>; gulp: SharedValue<number>;
};
const PocketContext = createContext<Ctx | null>(null);
/** Read or change what's in the pocket from any screen. */
export const usePocket = () => { const c = useContext(PocketContext); if (!c) throw new Error('Wrap your app in PocketProvider.'); return c; };

/** Put this above your navigator, so the pocket keeps its things when the screen changes. */
export function PocketProvider({ children, limit = 6 }: { children: ReactNode; limit?: number }) {
  const [things, set] = useState<Pocketed[]>([]);
  const now = useRef(things); now.current = things;
  const mouth = useRef({ x: 0, y: 1e6, w: 0 }), open = useSharedValue(0), gulp = useSharedValue(0);
  const value = useMemo<Ctx>(() => ({
    things, mouth, open, gulp,
    stash: (t) => set((l) => (l.length >= limit || l.some((x) => x.id === t.id) ? l : [...l, t])),
    take: (id) => { const t = now.current.find((x) => x.id === id); set((l) => l.filter((x) => x.id !== id)); return t; },
    empty: () => set([]),
  }), [things, limit, open, gulp]);
  return <PocketContext.Provider value={value}>{children}</PocketContext.Provider>;
}

/** Anything inside this can be picked up and dropped into the pocket. */
export function Carry({ thing, children, style }: { thing: Pocketed; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { things, stash, mouth, open, gulp } = usePocket();
  const inside = things.some((t) => t.id === thing.id);
  const x = useSharedValue(0), y = useSharedValue(0), up = useSharedValue(0), s = useSharedValue(1);
  const [front, setFront] = useState(false);
  const drop = useCallback((ax: number, ay: number) => {
    const m = mouth.current;
    open.set(withSpring(0, { duration: 420, dampingRatio: 0.5 }));
    if (ay > m.y - 40 && ax > m.x && ax < m.x + m.w) {
      y.set(withTiming(y.get() + Math.max(20, m.y + 50 - ay), { duration: 170 }));
      s.set(withTiming(0.3, { duration: 170 }, (ok) => { if (ok) scheduleOnRN(land); }));
    } else { x.set(withSpring(0, { duration: 460, dampingRatio: 0.7 })); y.set(withSpring(0, { duration: 460, dampingRatio: 0.7 })); up.set(withSpring(0)); setFront(false); }
  }, [mouth, open, x, y, s, up]);
  const land = useCallback(() => { feel.land(true); stash(thing); gulp.set(withSequence(withTiming(1, { duration: 70 }), withSpring(0, { duration: 700, dampingRatio: 0.25 }))); }, [stash, thing, gulp]);
  useEffect(() => { if (!inside) { const was = s.get() < 0.9; setFront(false); x.set(0); y.set(0); up.set(0); if (was) { s.set(0.6); s.set(withSpring(1, { duration: 480, dampingRatio: 0.5 })); } } }, [inside, x, y, up, s]);
  const pan = usePanGesture({
    activateAfterLongPress: 160, enabled: !inside,
    onActivate: () => { 'worklet'; up.set(withSpring(1, { duration: 300, dampingRatio: 0.5 })); open.set(withSpring(1, { duration: 420, dampingRatio: 0.5 })); scheduleOnRN(setFront, true); scheduleOnRN(feel.pickUp); },
    onUpdate: (e) => { 'worklet'; x.set(e.translationX); y.set(e.translationY); },
    onDeactivate: (e) => { 'worklet'; scheduleOnRN(drop, e.absoluteX, e.absoluteY); },
  });
  const held = useAnimatedStyle(() => ({ opacity: s.get() < 0.32 ? 0 : 1, transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${up.get() * -4 + x.get() * 0.03}deg` }, { scale: s.get() * (1 + up.get() * 0.06) }] }));
  return <GestureDetector gesture={pan}><Animated.View accessible accessibilityLabel={`${thing.label}${inside ? ', in your pocket' : ''}`} accessibilityActions={[{ name: 'pocket', label: 'Put in pocket' }]} onAccessibilityAction={land} style={[style, { zIndex: front ? 50 : 0 }, held]}>{children}</Animated.View></GestureDetector>;
}

/** The pocket itself. It sags with what's in it. Tap something to take it out. */
export function Pocket({ onTake, tone }: { onTake?: (t: Pocketed) => void; tone: Tone }) {
  const { things, take, mouth, open, gulp } = usePocket();
  const [w, onLayout] = useWide();
  const box = useRef<ComponentRef<typeof View>>(null), load = useSharedValue(0);
  useEffect(() => { load.set(withSpring(things.length, { duration: 700, dampingRatio: 0.3 })); }, [things.length, load]);
  // Rounded cloth: the mouth droops and the bottom fills out as it gets heavier.
  const H = 150, MOUTH = 58;
  const cloth = useAnimatedProps(() => {
    const o = open.get() * 12, l = Math.min(6, load.get()), g = gulp.get(), b = H - 20 + l * 2.5 + g * 9, dip = MOUTH + 6 + l * 3 + o + g * 6, out = l * 1.6 + g * 4;
    return { d: `M6 ${MOUTH - 4}Q${w / 2} ${dip} ${w - 6} ${MOUTH - 4}L${w - 10 + out * 0.4} ${b - 34}Q${w - 14} ${b} ${w - 52} ${b}H52Q14 ${b} ${10 - out * 0.4} ${b - 34}Z` };
  });
  const seam = useAnimatedProps(() => { const l = Math.min(6, load.get()), o = open.get() * 12, dip = MOUTH + 20 + l * 3 + o + gulp.get() * 6; return { d: `M18 ${MOUTH + 10}Q${w / 2} ${dip} ${w - 18} ${MOUTH + 10}` }; });
  const measure = () => box.current?.measureInWindow((x, y, bw) => { mouth.current = { x, y: y + MOUTH, w: bw }; });
  return (
    <View ref={box} collapsable={false} onLayout={(e) => { onLayout(e); measure(); }} onTouchStart={measure} style={{ height: H }}>
      {w > 0 && <>
        <Ink w={w} h={H}><Path d={`M6 ${MOUTH - 4}Q${w / 2} ${MOUTH - 14} ${w - 6} ${MOUTH - 4}V${MOUTH + 6}H6Z`} fill={tone.soft} /></Ink>
        {things.map((t, i) => <Peek key={t.id} t={t} i={i} n={things.length} w={w} mouth={MOUTH} onTake={() => { const got = take(t.id); if (got) { feel.pickUp(); onTake?.(got); } }} tone={tone} />)}
        <Ink w={w} h={H}><APath animatedProps={cloth} fill={tone.ink} /><APath animatedProps={seam} stroke={tone.field} strokeWidth={2.5} strokeDasharray="8 7" strokeLinecap="round" fill="none" /></Ink>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 34 }}><T s={16} b c={tone.field} style={{ textAlign: 'center' }}>{things.length ? `${things.length} in your pocket` : 'Drop things here'}</T></View>
      </>}
    </View>
  );
}
function Peek({ t, i, n, w, mouth, onTake, tone }: { t: Pocketed; i: number; n: number; w: number; mouth: number; onTake: () => void; tone: Tone }) {
  const goal = ((i + 1) / (n + 1)) * w, x = useSharedValue(goal), y = useSharedValue(30);
  useEffect(() => { x.set(withSpring(goal, { duration: 520, dampingRatio: 0.6 })); }, [goal, x]);
  useEffect(() => { y.set(withSpring(0, { duration: 560, dampingRatio: 0.45 })); }, [y]);
  const tap = useTapGesture({ onActivate: () => { 'worklet'; y.set(withTiming(-30, { duration: 110 }, (ok) => { if (ok) scheduleOnRN(onTake); })); } });
  const at = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - 48 }, { translateY: y.get() + Math.abs(goal - w / 2) * -0.03 }, { rotate: `${(goal - w / 2) * 0.04 + (chance(i, 4) - 0.5) * 9}deg` }] }));
  return (
    <GestureDetector gesture={tap}>
      <Animated.View accessible accessibilityRole="button" accessibilityLabel={`Take out ${t.label}`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onTake} hitSlop={6} style={[{ position: 'absolute', left: 0, top: mouth - 46, width: 96, height: 70, borderRadius: 12, backgroundColor: t.color ?? tone.prop, paddingTop: 10, paddingHorizontal: 8 }, at]}><T s={14} b c={over(t.color ?? tone.prop, tone)} lines={1} style={{ textAlign: 'center' }}>{t.label}</T></Animated.View>
    </GestureDetector>
  );
}
