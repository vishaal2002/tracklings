import { createContext, useCallback, useContext, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Character, type KitId, type Look, type Mood, type Status } from '../src';
import { fieldFor } from '../src/core/palette';
import { feel } from '../src/parts/feel';

const APath = Animated.createAnimatedComponent(Path);
export const FONTS = { regular: 'Gabarito_400Regular', bold: 'Gabarito_700Bold' };
export const INK = '#221F2B', PAPER = '#F7F6F9';

/** The room around the cards. Night is for the demo screen; the cards bring their own. */
const DAY = { ink: INK, paper: PAPER, quiet: '#5F5A6B', line: '#CFCAD9', look: {} as Look };
const NIGHT = { ink: '#F3F0FA', paper: '#17151E', quiet: '#A9A3B8', line: '#3B3747' };
type RoomValue = typeof DAY;
const RoomContext = createContext<RoomValue>(DAY);
export const roomFor = (look: Look): RoomValue => ({ ...(look.scheme === 'dark' ? NIGHT : DAY), look });
export const Room = RoomContext.Provider;
export const useRoom = () => useContext(RoomContext);

/** The timeline is a string. The character rides it, and it sags, stretches and twangs. */
export function Wire({ kit, mood, status, value, width, onChange, onHold }: { kit: KitId; mood: Mood; status: Status; value: number; width: number; onChange: (v: number) => void; onHold: (on: boolean) => void }) {
  const room = useRoom(), f = fieldFor(kit, status, room.look);
  const pad = 34, run = width - pad * 2, mid = 52;
  const x = useSharedValue(pad + run * value), sag = useSharedValue(0), held = useSharedValue(0), notch = useSharedValue(Math.round(value * 24)), from = useSharedValue(0);
  useEffect(() => { if (held.get() === 0) x.set(withSpring(pad + run * value, { duration: 600, dampingRatio: 0.8 })); }, [value, run, x, held]);
  const pan = usePanGesture({
    activeOffsetX: [-2, 2], failOffsetY: [-30, 30],
    onBegin: () => { 'worklet'; from.set(x.get()); held.set(1); sag.set(withSpring(14, { duration: 300, dampingRatio: 0.6 })); scheduleOnRN(onHold, true); },
    onUpdate: (e) => {
      'worklet';
      const to = from.get() + e.translationX, a = pad, b = pad + run;
      x.set(to < a ? a + (to - a) * 0.2 : to > b ? b + (to - b) * 0.2 : to);
      sag.set(14 + Math.max(-34, Math.min(30, e.translationY * 0.5)));
      const n = Math.round(Math.max(0, Math.min(1, (x.get() - pad) / run)) * 24);
      if (n !== notch.get()) { notch.set(n); scheduleOnRN(onChange, n / 24); scheduleOnRN(feel.tick); }
    },
    onFinalize: () => { 'worklet'; held.set(0); sag.set(withSpring(0, { duration: 900, dampingRatio: 0.14 })); x.set(withSpring(pad + (run * notch.get()) / 24, { duration: 360, dampingRatio: 0.7 })); scheduleOnRN(onHold, false); },
  });
  const done = useAnimatedProps(() => ({ d: `M8 ${mid}Q${(8 + x.get()) / 2} ${mid + sag.get() * 0.9} ${x.get()} ${mid + sag.get()}` }));
  const left = useAnimatedProps(() => ({ d: `M${x.get()} ${mid + sag.get()}Q${(width - 8 + x.get()) / 2} ${mid + sag.get() * 0.9} ${width - 8} ${mid}` }));
  const rider = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - 30 }, { translateY: mid + sag.get() - 54 }, { rotate: `${sag.get() * -0.4}deg` }, { scale: 1 + held.get() * 0.08 }] }));
  const lookX = useDerivedValue<number>(() => withTiming(held.get() ? 0.8 : 0, { duration: 160 }));
  return (
    <GestureDetector gesture={pan}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel="Timeline" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(1, Math.max(0, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1) / 12)))}
        style={{ width, height: 96 }}>
        <Svg width={width} height={96} style={StyleSheet.absoluteFill}>
          <APath animatedProps={left} stroke={room.line} strokeWidth={5} strokeLinecap="round" fill="none" />
          <APath animatedProps={done} stroke={room.ink} strokeWidth={5} strokeLinecap="round" fill="none" />
        </Svg>
        <Animated.View style={[styles.rider, { backgroundColor: f.field }, rider]}><Character kit={kit} mood={mood} status={status} paint={f} size={46} lookX={lookX} /></Animated.View>
      </View>
    </GestureDetector>
  );
}

const FACES: [Status, string, Mood][] = [['live', 'Normal', 'busy'], ['late', 'Late', 'worried'], ['offline', 'Offline', 'worried'], ['paused', 'Paused', 'calm'], ['cancelled', 'Cancelled', 'out'], ['failed', 'Failed', 'out']];

/** Choose a state by its face. */
export function Faces({ kit, status, onPick }: { kit: KitId; status: Status; onPick: (s: Status) => void }) {
  return <View style={styles.faces}>{FACES.map(([id, label, mood]) => <Face key={id} kit={kit} id={id} label={label} mood={mood} on={status === id} onPick={onPick} />)}</View>;
}
function Face({ kit, id, label, mood, on, onPick }: { kit: KitId; id: Status; label: string; mood: Mood; on: boolean; onPick: (s: Status) => void }) {
  const room = useRoom(), f = fieldFor(kit, id, room.look);
  const lift = useSharedValue(on ? 1 : 0), down = useSharedValue(0);
  useEffect(() => { lift.set(withSpring(on ? 1 : 0, { duration: 480, dampingRatio: 0.42 })); }, [on, lift]);
  const tap = useTapGesture({
    onBegin: () => { 'worklet'; down.set(withTiming(1, { duration: 70 })); },
    onActivate: () => { 'worklet'; scheduleOnRN(onPick, id); scheduleOnRN(feel.pickUp); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 350, dampingRatio: 0.4 })); },
  });
  const plate = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.34 + lift.get() * 0.66 - down.get() * 0.12 }] }));
  const pop = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() * 9 + down.get() * 5 }, { scaleX: 1 + down.get() * 0.1 }, { scaleY: 1 - down.get() * 0.14 }] }));
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => onPick(id)} style={styles.face}>
        <View style={styles.seat}>
          <Animated.View style={[styles.plate, { backgroundColor: f.field }, plate]} />
          <Animated.View style={[styles.stand, pop]}><Character kit={kit} mood={mood} status={id} paint={f} size={54} /></Animated.View>
        </View>
        <Text maxFontSizeMultiplier={1.3} style={[styles.faceText, { color: room.ink }, on && { fontFamily: FONTS.bold }]}>{label}</Text>
      </View>
    </GestureDetector>
  );
}

/** The character sits on the button and ducks when you press it. */
export function PerchButton({ kit, label, happy, onPress }: { kit: KitId; label: string; happy: boolean; onPress: () => void }) {
  const room = useRoom(), f = fieldFor(kit, 'live', room.look);
  const down = useSharedValue(0);
  const go = useCallback(() => { feel.land(true); onPress(); }, [onPress]);
  const tap = useTapGesture({
    maxDuration: 5000,
    onBegin: () => { 'worklet'; down.set(withSpring(1, { duration: 160, dampingRatio: 1 })); },
    onActivate: () => { 'worklet'; scheduleOnRN(go); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 620, dampingRatio: 0.28 })); },
  });
  const cap = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 8 }] }));
  const duck = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 30 }, { scaleY: 1 - down.get() * 0.22 }, { scaleX: 1 + down.get() * 0.12 }] }));
  const look = useDerivedValue(() => 0.6);
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress} style={styles.perch}>
        <Animated.View style={[styles.sitter, duck]}><Character kit={kit} mood={happy ? 'happy' : 'alert'} paint={f} size={64} lookY={look} blinks /></Animated.View>
        <View style={[styles.base, { backgroundColor: f.soft }]} />
        <Animated.View style={[styles.cap, { backgroundColor: room.ink }, cap]}><Text maxFontSizeMultiplier={1.4} style={[styles.capText, { color: room.paper }]}>{label}</Text></Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  rider: { position: 'absolute', left: 0, top: 0, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', flexWrap: 'wrap' },
  face: { width: '33.33%', alignItems: 'center', paddingBottom: 10, minHeight: 100 },
  seat: { width: 84, height: 72, justifyContent: 'flex-end', alignItems: 'center' },
  plate: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 60, borderRadius: 22, transformOrigin: '50% 100%' },
  stand: { transformOrigin: '50% 100%', marginBottom: 4 },
  faceText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 20, color: INK, marginTop: 5 },
  perch: { height: 124, justifyContent: 'flex-end' },
  sitter: { position: 'absolute', right: 34, top: 0, transformOrigin: '50% 100%' },
  base: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 62, borderRadius: 24 },
  cap: { height: 62, marginBottom: 8, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  capText: { fontFamily: FONTS.bold, fontSize: 18, color: PAPER },
});
