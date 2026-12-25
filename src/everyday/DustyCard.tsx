import { useCallback, useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { chance, Ink, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const FULL = 1050, REACH = 27, SIZES = [1.5, 2.5, 4.2];

/**
 * Data that shows its age. The older it gets, the dustier it looks.
 * Wipe it clean and it refreshes.
 */
export function DustyCard({ age, stale, height, label, onRefresh, tone, dust: shade, children }: { age: number; dust?: string; stale: number; height: number; label: string; onRefresh: () => void; tone: Tone; children: ReactNode }) {
  const [w, onLayout] = useWide();
  const count = Math.round(FULL * Math.min(1, Math.max(0, (age / stale - 0.15) / 0.85)));
  // x, y, wiped. One flat list, so a thousand specks cost one array and three paths.
  const dust = useSharedValue<number[]>([]);
  const blow = useSharedValue(0), wiped = useSharedValue(0), sent = useSharedValue(0);
  useEffect(() => {
    if (!w) return;
    const lay = () => {
    const d: number[] = [];
    // Dust gathers at the edges and in the corners first.
    for (let i = 0; i < count; i++) { const u = chance(i, 2), v = chance(i, 13), k = i % 3 === 0 ? 0.35 : 1; d.push(w * (u < 0.5 ? u * k : 1 - (1 - u) * k), height * (v < 0.4 ? v : 1 - (1 - v) * k), 0); }
    dust.set(d); wiped.set(0); sent.set(0); blow.set(0);
    };
    // Fresh data can arrive while the last of the dust is still blowing off.
    if (sent.get() && count < 60) { const t = setTimeout(lay, 430); return () => clearTimeout(t); }
    lay();
  }, [count, w, height, dust, wiped, sent, blow]);
  const done = useCallback(() => { feel.done(); onRefresh(); }, [onRefresh]);
  const lx = useSharedValue(0), ly = useSharedValue(0);
  const wipe = (x: number, y: number, dx: number, dy: number) => {
    'worklet';
    const d = dust.get().slice(), len = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(len / 14));
    let fresh = 0;
    for (let i = 0; i < d.length; i += 3) {
      if (d[i + 2]! >= 3) continue;
      for (let s = 1; s <= steps; s++) {
        const px = x - dx + (dx * s) / steps, py = y - dy + (dy * s) / steps, ex = d[i]! - px, ey = d[i + 1]! - py, r = Math.hypot(ex, ey);
        if (r < REACH) {
          // Pushed ahead of the finger into a little ridge. After a few shoves it lifts off.
          const push = (REACH - r + 1) / Math.max(1, r);
          d[i] = d[i]! + ex * push + dx * 0.12; d[i + 1] = d[i + 1]! + ey * push + dy * 0.12;
          if (d[i + 2] === 0) fresh++;
          d[i + 2] = d[i + 2]! + (((i / 3) % 5) + 1) * 0.3;
        }
      }
    }
    dust.set(d);
    wiped.set(wiped.get() + fresh);
    if (!sent.get() && d.length > 60 && wiped.get() > (d.length / 3) * 0.6) { sent.set(1); blow.set(withTiming(1, { duration: 420 })); scheduleOnRN(done); }
  };
  const pan = usePanGesture({
    enabled: count > 20, activeOffsetX: [-6, 6], failOffsetY: [-12, 12],
    onActivate: (e) => { 'worklet'; lx.set(e.x); ly.set(e.y); },
    onUpdate: (e) => { 'worklet'; wipe(e.x, e.y, e.x - lx.get(), e.y - ly.get()); lx.set(e.x); ly.set(e.y); },
  });
  return (
    <GestureDetector gesture={pan}>
      <View onLayout={onLayout} accessible accessibilityLabel={label} accessibilityActions={[{ name: 'activate', label: 'Refresh' }]} onAccessibilityAction={onRefresh} style={{ height, overflow: 'hidden', borderRadius: 26, backgroundColor: tone.prop }}>
        {children}
        {w > 0 && <Ink w={w} h={height}>{SIZES.map((s, k) => <Specks key={s} k={k} size={s} dust={dust} blow={blow} color={shade ?? tone.soft} />)}</Ink>}
      </View>
    </GestureDetector>
  );
}
function Specks({ k, size, dust, blow, color }: { k: number; size: number; dust: SharedValue<number[]>; blow: SharedValue<number>; color: string }) {
  const d = useAnimatedProps(() => {
    const all = dust.get(), b = blow.get();
    let p = '';
    for (let i = k * 3; i < all.length; i += 9) if (all[i + 2]! < 3) p += `M${(all[i]! + b * 60 * (1 + (i % 7) * 0.2)).toFixed(1)} ${(all[i + 1]! - b * 90 * (1 + (i % 5) * 0.2)).toFixed(1)}l${((i % 11) - 5) * 0.55 + 0.1} ${((i % 7) - 3) * 0.6}`;
    return { d: p || 'M-9 -9h.1', strokeWidth: size * (1 - b) };
  });
  return <APath animatedProps={d} stroke={color} strokeLinecap="round" />;
}
