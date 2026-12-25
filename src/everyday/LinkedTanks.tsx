import { useCallback, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Ink, T, useWide, type Tone } from './base';
import { pour } from './pour';

const APath = Animated.createAnimatedComponent(Path);
const H = 220, GAP = 12;
export type Tank = { id: string; label: string; amount: number };

/** One budget in connected tanks. Push one level down and the rest rise. The total can't be broken. */
export function LinkedTanks({ tanks, locked, step, onChange, onLock, format, tone }: {
  tanks: Tank[]; locked: string[]; step: number; onChange: (amounts: number[]) => void; onLock: (id: string) => void; format: (n: number) => string; tone: Tone;
}) {
  const [w, onLayout] = useWide();
  const amounts = tanks.map((t) => t.amount), locks = tanks.map((t) => locked.includes(t.id));
  const total = amounts.reduce((a, b) => a + b, 0), cap = Math.round((total * 0.75) / step) * step;
  const tw = (w - GAP * (tanks.length - 1)) / tanks.length;
  return (
    <View onLayout={onLayout}>
      {w > 0 && <Ink w={w} h={H + 30}><Path d={`M${tw / 2} ${H - 6}V${H + 14}H${w - tw / 2}V${H - 6}${tanks.slice(1, -1).map((_, i) => `M${tw / 2 + (i + 1) * (tw + GAP)} ${H - 6}V${H + 14}`).join('')}`} stroke={tone.ink} strokeWidth={14} strokeLinejoin="round" fill="none" /><Path d={`M${tw / 2} ${H - 6}V${H + 14}H${w - tw / 2}V${H - 6}${tanks.slice(1, -1).map((_, i) => `M${tw / 2 + (i + 1) * (tw + GAP)} ${H - 6}V${H + 14}`).join('')}`} stroke={tone.prop} strokeWidth={6} strokeLinejoin="round" fill="none" /></Ink>}
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {w > 0 && tanks.map((t, i) => <One key={t.id} i={i} tank={t} w={tw} cap={cap} amounts={amounts} locks={locks} step={step} onChange={onChange} onLock={onLock} format={format} tone={tone} />)}
      </View>
    </View>
  );
}

function One({ i, tank, w, cap, amounts, locks, step, onChange, onLock, format, tone }: {
  i: number; tank: Tank; w: number; cap: number; amounts: number[]; locks: boolean[]; step: number; onChange: (a: number[]) => void; onLock: (id: string) => void; format: (n: number) => string; tone: Tone;
}) {
  const inner = H - 12, lock = locks[i]!;
  const y = useSharedValue(inner * (1 - tank.amount / cap));
  const slosh = useSharedValue(0), start = useSharedValue<number[]>(amounts), last = useSharedValue(tank.amount), held = useSharedValue(0);
  useEffect(() => {
    y.set(withSpring(inner * (1 - tank.amount / cap), { duration: held.get() ? 160 : 520, dampingRatio: held.get() ? 1 : 0.55 }));
    slosh.set(withSequence(withTiming(slosh.get() > 0 ? -1 : 1, { duration: 90 }), withSpring(0, { duration: 900, dampingRatio: 0.18 })));
  }, [tank.amount, cap, inner, y, slosh, held]);
  const send = useCallback((next: number[]) => { feel.tick(); onChange(next); }, [onChange]);
  const pan = usePanGesture({
    minDistance: 2, enabled: !lock,
    onBegin: () => { 'worklet'; start.set(amounts); last.set(tank.amount); held.set(1); },
    onUpdate: (e) => {
      'worklet';
      // Always poured from where the drag began, so sliding back undoes it exactly.
      const next = pour(start.get(), locks, i, start.get()[i]! - (e.translationY / inner) * cap, step, cap);
      if (next[i] !== last.get()) { last.set(next[i]!); scheduleOnRN(send, next); }
    },
    onFinalize: () => { 'worklet'; held.set(0); },
  });
  const surface = useAnimatedProps(() => {
    const s = slosh.get() * 7, iw = w - 12;
    return { d: `M0 ${10 + s}C${iw * 0.3} ${10 - s * 1.3} ${iw * 0.7} ${10 + s * 1.3} ${iw} ${10 - s}V${H + 20}H0Z` };
  });
  const level = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() - 10 }] }));
  const move = (n: number) => send(pour(amounts, locks, i, tank.amount + n * step, step, cap));
  return (
    <View style={{ width: w }}>
      <GestureDetector gesture={pan}>
        <View accessible accessibilityRole="adjustable" accessibilityLabel={tank.label} accessibilityValue={{ text: format(tank.amount) + (lock ? ', locked' : '') }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => !lock && move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          style={{ height: H, borderRadius: 24, borderWidth: 6, borderColor: tone.ink, backgroundColor: tone.soft, overflow: 'hidden' }}>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, level]}>
            <Svg width={w} height={H + 20}><APath animatedProps={surface} fill={tone.prop} /></Svg>
            {!lock && <View style={{ position: 'absolute', left: w / 2 - 6 - 17, top: 26, width: 34, height: 6, borderRadius: 3, backgroundColor: tone.field }} />}
          </Animated.View>
        </View>
      </GestureDetector>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: lock }} accessibilityLabel={`Lock ${tank.label}`} onPress={() => { feel.land(!lock); onLock(tank.id); }} style={{ paddingTop: 30, minHeight: 92 }}>
        <T s={20} b c={tone.ink} lines={1}>{format(tank.amount)}</T>
        <T s={15} c={tone.ink} lines={1}>{tank.label}</T>
        <T s={14} c={tone.ink} style={{ textDecorationLine: 'underline', marginTop: 4 }}>{lock ? 'Unlock' : 'Lock'}</T>
      </Pressable>
      {lock && <Cork w={w} tone={tone} />}
    </View>
  );
}

function Cork({ w, tone }: { w: number; tone: Tone }) {
  const y = useSharedValue(-26);
  useEffect(() => { y.set(withSpring(0, { duration: 420, dampingRatio: 0.45 })); }, [y]);
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: w / 2 - 24, top: -16, width: 48, height: 32, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, backgroundColor: tone.ink }, drop]} />;
}
