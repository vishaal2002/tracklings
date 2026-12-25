import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, LinearTransition, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { chance, Ink, T, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const ROW = 66;

/**
 * Wipe a row away and it leaves a wet mark. While it's wet, touch it to bring the row back.
 * When it dries, the row is really gone. No toast, no countdown, and undo sits where the row was.
 */
export function DryingList<I extends { id: string; title: string }>({ items, seconds = 6, onGone, render, tone }: { items: I[]; seconds?: number; onGone: (id: string) => void; render?: (item: I) => ReactNode; tone: Tone }) {
  const [w, onLayout] = useWide();
  const wet = useRef(new Set<string>()), gone = useRef(onGone);
  gone.current = onGone;
  // Leaving the screen counts as letting it dry. Nothing stays half deleted.
  useEffect(() => { const w0 = wet.current; return () => { for (const id of w0) gone.current(id); }; }, []);
  const mark = useCallback((id: string, on: boolean) => { if (on) wet.current.add(id); else wet.current.delete(id); }, []);
  const dry = useCallback((id: string) => { wet.current.delete(id); gone.current(id); }, []);
  return <View onLayout={onLayout} style={{ gap: 8 }}>{w > 0 && items.map((it) => <Animated.View key={it.id} layout={LinearTransition.springify().duration(420).dampingRatio(0.8)}><Row item={it} w={w} seconds={seconds} mark={mark} dry={dry} tone={tone}>{render ? render(it) : <T s={18} b c={tone.field} lines={1}>{it.title}</T>}</Row></Animated.View>)}</View>;
}

function Row({ item, w, seconds, mark, dry, tone, children }: { item: { id: string; title: string }; w: number; seconds: number; mark: (id: string, on: boolean) => void; dry: (id: string) => void; tone: Tone; children: ReactNode }) {
  const [isWet, setWet] = useState(false);
  const x = useSharedValue(0), t = useSharedValue(0), rise = useSharedValue(1);
  const soak = useCallback(() => {
    feel.pickUp(); setWet(true); mark(item.id, true);
    t.set(0); t.set(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }, (ok) => { if (ok) scheduleOnRN(dry, item.id); }));
  }, [item.id, seconds, mark, dry, t]);
  const back = useCallback(() => { feel.land(false); cancelAnimation(t); mark(item.id, false); setWet(false); x.set(0); rise.set(0); rise.set(withSpring(1, { duration: 520, dampingRatio: 0.5 })); }, [item.id, mark, t, x, rise]);
  const pan = usePanGesture({
    activeOffsetX: [-8, 8], failOffsetY: [-12, 12], enabled: !isWet,
    onUpdate: (e) => { 'worklet'; x.set(e.translationX); },
    onDeactivate: (e) => {
      'worklet';
      const far = Math.abs(e.translationX) > w * 0.34 || Math.abs(e.velocityX) > 700;
      if (far && !e.canceled) x.set(withTiming(Math.sign(e.translationX) * (w + 30), { duration: 180 }, (ok) => { if (ok) scheduleOnRN(soak); }));
      else x.set(withSpring(0, { duration: 420, dampingRatio: 0.6 }));
    },
  });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scaleX: 0.9 + rise.get() * 0.1 }, { scaleY: 0.6 + rise.get() * 0.4 }] }));
  const pool = useAnimatedProps(() => {
    // Dries from the edges in, and splits into a few last patches like water on stone.
    const p = t.get(), n = 11, rx = (w / n) * 0.96;
    let d = '';
    for (let i = 0; i < n; i++) {
      const life = 0.72 + chance(i, 4) * 0.28 - Math.abs(i - (n - 1) / 2) * 0.035, s = Math.sqrt(Math.max(0, 1 - p / life));
      if (s < 0.05) continue;
      const cx = rx * 0.55 + (i * (w - rx * 1.1)) / (n - 1), cy = ROW / 2 + (chance(i, 8) - 0.5) * 8, a = rx * (0.35 + 0.65 * s) * Math.min(1, s * 2), b = (ROW / 2 - 4) * s;
      d += `M${cx - a} ${cy}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0`;
    }
    return { d: d || 'M0 0' };
  });
  const words = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (0.92 - t.get()) * 5)) }));
  return (
    <View style={{ height: ROW }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: isWet ? 1 : 0 }} pointerEvents={isWet ? 'auto' : 'none'}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={`Undo. Bring back ${item.title}`} accessibilityElementsHidden={!isWet} importantForAccessibility={isWet ? 'yes' : 'no-hide-descendants'} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
          <Ink w={w} h={ROW}><APath animatedProps={pool} fill={tone.soft} /></Ink>
          <Animated.View style={[{ flexDirection: 'row', justifyContent: 'space-between' }, words]}><T s={18} b c={tone.ink} lines={1} style={{ flex: 1 }}>{item.title}</T><T s={16} c={tone.ink}>Undo</T></Animated.View>
        </Pressable>
      </Animated.View>
      {!isWet && <GestureDetector gesture={pan}><Animated.View accessible accessibilityLabel={item.title} accessibilityActions={[{ name: 'delete', label: 'Delete' }]} onAccessibilityAction={soak} style={[{ height: ROW, borderRadius: 18, backgroundColor: tone.ink, justifyContent: 'center', paddingHorizontal: 20 }, row]}>{children}</Animated.View></GestureDetector>}
    </View>
  );
}
