import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

const N = 18;
/** Fixed throws, so it is lively but never a mess. */
const THROWS = Array.from({ length: N }, (_, i) => {
  const a = -Math.PI * (0.14 + 0.72 * (i / (N - 1))), power = 300 + ((i * 97) % 5) * 58;
  return { vx: Math.cos(a) * power * 1.05, vy: Math.sin(a) * power * 1.35, turn: ((i * 53) % 7) * 190 - 570, w: 6 + ((i * 31) % 3) * 4, h: 6 + ((i * 17) % 4) * 4, round: i % 3 === 0 };
});

function Bit({ t, i, color }: { t: SharedValue<number>; i: number; color: string }) {
  const b = THROWS[i]!;
  const fly = useAnimatedStyle(() => {
    const s = t.get();
    return {
      opacity: s <= 0 ? 0 : s > 1.1 ? Math.max(0, 1 - (s - 1.1) * 4) : 1,
      // Straight ballistics from one clock: no per-piece animation to keep in step.
      transform: [{ translateX: b.vx * s * (1 - s * 0.22) }, { translateY: b.vy * s + 560 * s * s }, { rotate: `${b.turn * s}deg` }, { scaleX: Math.cos(s * 7 + i) }],
    };
  });
  return <Animated.View style={[styles.bit, { width: b.w, height: b.round ? b.w : b.h, borderRadius: b.round ? 9 : 2, backgroundColor: color }, fly]} />;
}

/** Plays once when something finishes, then unmounts. */
export const Burst = memo(function Burst({ colors, onEnd }: { colors: string[]; onEnd: () => void }) {
  const t = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1.35, { duration: 1350, easing: Easing.linear }));
    ring.set(withTiming(1, { duration: 560, easing: Easing.bezier(0.16, 1, 0.3, 1) }));
    const timer = setTimeout(onEnd, 1450);
    return () => clearTimeout(timer);
  }, [t, ring, onEnd]);
  const wave = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - ring.get()), transform: [{ scale: 0.12 + ring.get() * 1 }] }));
  return (
    <View pointerEvents="none" style={styles.at}>
      <Animated.View style={[styles.ring, { backgroundColor: colors[0] }, wave]} />
      {THROWS.map((_, i) => <Bit key={i} t={t} i={i} color={colors[i % colors.length]!} />)}
    </View>
  );
});

const styles = StyleSheet.create({
  at: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  ring: { position: 'absolute', left: -230, top: -230, width: 460, height: 460, borderRadius: 230 },
  bit: { position: 'absolute' },
});
