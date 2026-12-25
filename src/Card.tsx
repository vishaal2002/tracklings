import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, useManualGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Character } from './character/Character';
import { TIMED, toMoment } from './core/moment';
import type { KitId, KitStates } from './core/types';
import { SCENES } from './kits/scenes';
import { SCENE, type SceneProps } from './kits/set';
import { Digits } from './parts/Digits';
import { feel } from './parts/feel';
import { Kinetic } from './parts/Kinetic';
import { useGlide } from './parts/motion';
import { ScrollingContext, StageContext, useTilt, type Handlers, type Peek, type Stage } from './parts/stage';
import { useNow } from './parts/useNow';
import { useField, useStyling, type KitStyling, type Styling } from './theme';

export type CardOptions = Handlers & Styling & KitStyling & {
  /** `card` shows the full scene, `row` is for lists and `chip` is for headers and tab bars. */
  size?: 'card' | 'row' | 'chip';
  /** Tapping the card, but not its character. `top` is where the card sits on screen. */
  onPress?: (top: number) => void;
  /** One thing the person can do now, such as "Call rider". */
  action?: { label: string; onPress: () => void };
  /** Set to 0 while the card is off screen, so tilting the phone costs nothing. */
  visible?: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Everything a drag can do, a screen reader can do too. */
function spokenActions(kit: KitId, h: Handlers, paused: boolean) {
  const list: { name: string; label: string }[] = [];
  if (h.onAddTime && (kit === 'parking' || kit === 'cooking')) list.push({ name: 'add', label: kit === 'parking' ? 'Add 15 minutes' : 'Add 1 minute' });
  if (h.onSetTarget && kit === 'charging') list.push({ name: 'more', label: 'Raise limit by 5 percent' }, { name: 'less', label: 'Lower limit by 5 percent' });
  if (h.onLog && (kit === 'water' || kit === 'medicine')) list.push({ name: 'log', label: kit === 'water' ? 'Log a glass' : 'Log a dose' });
  if (h.onPause && kit === 'focus') list.push({ name: 'pause', label: paused ? 'Resume session' : 'Pause session' });
  return list;
}

export function TracklingsCard<K extends KitId>({ kit, state, size = 'card', onPress, action, visible, style, testID, onAddTime, onSetTarget, onPause, onLog, ...own }: CardOptions & { kit: K; state: KitStates[K] }) {
  const endsAt = 'endsAt' in state ? state.endsAt : 0;
  const now = useNow(TIMED.has(kit) && !['paused', 'cancelled', 'failed'].includes(state.status ?? ''), endsAt, visible);
  const { scheme, fonts, radius, words: wording, colors, art } = useStyling(kit, own);
  const m = toMoment(kit, state, now, { words: wording });
  const f = useField(kit, m.status, colors, scheme), ink = f.text ?? f.ink;
  const reduced = useReducedMotion();
  const row = size === 'row', chip = size === 'chip';
  const [w, setW] = useState(0);
  const [peek, setPeek] = useState<Peek>(null);
  const tall = useSharedValue(1), wide = useSharedValue(1);
  const touchX = useSharedValue(0), touchY = useSharedValue(0), touching = useSharedValue(0), down = useSharedValue(0);
  const tilt = useTilt();
  const always = useSharedValue(1), awake = visible ?? always;

  // Touch pushes the card, the phone's tilt nudges it. Held still while scrolling or off screen.
  const scrolling = useContext(ScrollingContext);
  const leanX = useSharedValue(0), leanY = useSharedValue(0);
  const calm = () => { 'worklet'; return awake.get() === 0 || (scrolling !== null && scrolling.get() === 1); };
  useAnimatedReaction(() => (calm() ? null : touching.get() ? (touchX.get() / wide.get()) * 2 - 1 : tilt ? tilt.x.get() * -1 : 0),
    (to, was) => { if (to !== null && to !== was) leanX.set(withSpring(to, { duration: 420, dampingRatio: 0.6 })); });
  useAnimatedReaction(() => (calm() ? null : touching.get() ? (touchY.get() / tall.get()) * 2 - 1 : tilt ? tilt.y.get() : 0),
    (to, was) => { if (to !== null && to !== was) leanY.set(withSpring(to, { duration: 420, dampingRatio: 0.6 })); });

  const follow = useManualGesture({
    onTouchesDown: (e) => { 'worklet'; const t = e.allTouches[0]; if (t) { touchX.set(t.x); touchY.set(t.y); touching.set(1); } },
    onTouchesMove: (e) => { 'worklet'; const t = e.allTouches[0]; if (t) { touchX.set(t.x); touchY.set(t.y); } },
    onTouchesUp: () => { 'worklet'; touching.set(0); },
    onTouchesCancel: () => { 'worklet'; touching.set(0); },
    onFinalize: () => { 'worklet'; touching.set(0); },
  });
  const press = useCallback((top: number) => { feel.pickUp(); onPress?.(top); }, [onPress]);
  const tap = useTapGesture({
    enabled: !!onPress, maxDistance: 14,
    onBegin: () => { 'worklet'; down.set(withTiming(1, { duration: 110 })); },
    onActivate: (e) => { 'worklet'; scheduleOnRN(press, e.absoluteY - e.y); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 420, dampingRatio: 0.5 })); },
  });
  const gesture = useSimultaneousGestures(follow, tap);

  const handlers = useMemo<Handlers>(() => ({ onAddTime, onSetTarget, onPause, onLog }), [onAddTime, onSetTarget, onPause, onLog]);
  const stage = useMemo<Stage>(() => ({ leanX, leanY, touchX, touchY, touching, awake, peek: setPeek, handlers, art, reduced, taps: !onPress }), [leanX, leanY, touchX, touchY, touching, awake, handlers, art, reduced, !onPress]);
  useEffect(() => setPeek(null), [m.status]);

  const solid = useAnimatedStyle(() => {
    const push = touching.get();
    return { transform: [{ perspective: 900 }, { rotateX: `${reduced ? 0 : leanY.get() * (push ? -4 : -1.5)}deg` }, { rotateY: `${reduced ? 0 : leanX.get() * (push ? 5 : 2)}deg` }, { scale: 1 - down.get() * 0.03 }] };
  });

  const Scene = SCENES[kit] as React.ComponentType<SceneProps<K>>;
  const bold = fonts ? { fontFamily: fonts.bold } : { fontWeight: '700' as const };
  const regular = fonts ? { fontFamily: fonts.regular } : null;
  const say = peek ? { headline: peek.headline, detail: peek.detail ?? '', value: peek.value ?? (peek.headline === 'Goal!' ? m.value : ''), unit: peek.unit ?? '' } : m;
  const actions = spokenActions(kit, handlers, m.status === 'paused');
  const onAction = (e: AccessibilityActionEvent) => {
    const goal = kit === 'charging' ? (state as KitStates['charging']).target ?? 100 : 0;
    switch (e.nativeEvent.actionName) {
      case 'activate': onPress?.(0); break;
      case 'add': onAddTime?.(kit === 'parking' ? 15 : 1); break;
      case 'more': onSetTarget?.(Math.min(100, goal + 5)); break;
      case 'less': onSetTarget?.(Math.max(20, goal - 5)); break;
      case 'log': onLog?.(kit === 'water' ? (state as KitStates['water']).glassMl ?? 250 : 1); break;
      case 'pause': onPause?.(m.status !== 'paused'); break;
    }
  };

  const shape = radius * (row ? 0.76 : chip ? 0.7 : 1);
  const words = (
    <View style={styles.words}>
      <Kinetic text={say.headline} style={[row ? styles.headRow : styles.head, bold, { color: ink }]} />
      <Text maxFontSizeMultiplier={1.6} numberOfLines={2} style={[styles.detail, regular, { color: ink }]}>{say.detail}</Text>
    </View>
  );
  const number = say.value ? (
    <View style={styles.number}>
      <Digits value={say.value} size={row ? 26 : say.value.length > 7 ? 28 : 42} color={ink} fontFamily={fonts?.bold} />
      {say.unit ? <Text maxFontSizeMultiplier={1.3} style={[styles.unit, row && styles.unitRow, regular, { color: ink }]}>{say.unit}</Text> : null}
    </View>
  ) : null;

  return (
    <StageContext.Provider value={stage}>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <Animated.View testID={testID} style={[chip && styles.shrink, solid, style]}>
          <Animated.View style={[styles.shell, { borderRadius: shape, backgroundColor: f.field, transitionProperty: 'backgroundColor', transitionDuration: 420, transitionTimingFunction: 'ease-out' }]}>
            <View
              accessible
              accessibilityRole={onPress ? 'button' : 'summary'}
              accessibilityLabel={m.spoken}
              accessibilityActions={onPress ? [{ name: 'activate' }, ...actions] : actions}
              onAccessibilityAction={onAction}
              // Clocks change every second, so only step and number kits announce themselves.
              accessibilityLiveRegion={TIMED.has(kit) ? 'none' : 'polite'}
              onLayout={(ev) => { const l = ev.nativeEvent.layout; setW(Math.round(l.width)); wide.set(Math.max(1, l.width)); tall.set(Math.max(1, l.height)); }}
            >
              {chip ? (
                <View style={styles.chip}>
                  <Character kit={kit} mood={m.mood} status={m.status} paint={f} art={art} size={38} lookX={leanX} lookY={leanY} blinks awake={awake} />
                  <Text maxFontSizeMultiplier={1.5} style={[styles.chipText, bold, { color: ink }]}>{m.chip}</Text>
                  <Fill progress={m.progress} color={ink} />
                </View>
              ) : row ? (
                <View style={styles.row}>
                  <Character kit={kit} mood={m.mood} status={m.status} paint={f} art={art} size={58} lookX={leanX} lookY={leanY} blinks awake={awake} />
                  {words}
                  {number}
                </View>
              ) : (
                <>
                  <View style={styles.scene}>{w > 0 ? <Scene m={m} s={state} w={w} f={f} font={fonts?.bold} /> : null}</View>
                  <View style={styles.foot}>{words}{number}</View>
                </>
              )}
            </View>
            {action && !chip ? <ActionButton label={action.label} onPress={action.onPress} ink={ink} field={f.field} radius={shape * 0.6} bold={bold} /> : null}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </StageContext.Provider>
  );
}

/** A chip's only progress mark: a line along the bottom fills up. */
function Fill({ progress, color }: { progress: number; color: string }) {
  const p = useGlide(progress, 700);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: p.get() }] }));
  return <View style={styles.track}><View style={[styles.fill, { backgroundColor: color, opacity: 0.25 }]} /><Animated.View style={[styles.fill, { backgroundColor: color }, grow]} /></View>;
}

/** A key, not a rectangle: it has an edge, and pressing sinks it flush. */
function ActionButton({ label, onPress, ink, field, radius, bold }: { label: string; onPress: () => void; ink: string; field: string; radius: number; bold: object }) {
  const down = useSharedValue(0);
  const tap = useTapGesture({
    onBegin: () => { 'worklet'; down.set(withTiming(1, { duration: 60 })); scheduleOnRN(feel.tick); },
    onActivate: () => { 'worklet'; scheduleOnRN(onPress); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 380, dampingRatio: 0.4 })); },
  });
  const cap = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 6 }] }));
  return (
    <GestureDetector gesture={tap} touchAction="pan-y">
      <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress} style={styles.key}>
        <View style={[styles.keyBase, { borderRadius: radius, backgroundColor: ink }]} />
        <Animated.View style={[styles.keyCap, { borderRadius: radius, backgroundColor: field, borderColor: ink }, cap]}>
          <Text maxFontSizeMultiplier={1.5} style={[styles.keyText, bold, { color: ink }]}>{label}</Text>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shell: { overflow: 'hidden' },
  shrink: { alignSelf: 'flex-start' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingLeft: 8, paddingRight: 16, paddingBottom: 2 },
  chipText: { fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  // Inset past the round ends, so the first few percent aren't cut off.
  track: { position: 'absolute', left: 22, right: 22, bottom: 4, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, transformOrigin: 'left' },
  scene: { height: SCENE, overflow: 'hidden' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18, minHeight: 84 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 12, paddingRight: 18, minHeight: 78 },
  words: { flex: 1, gap: 2 },
  head: { fontSize: 23, lineHeight: 27, letterSpacing: -0.2 },
  headRow: { fontSize: 18, lineHeight: 22 },
  detail: { fontSize: 15, lineHeight: 20 },
  number: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  unit: { fontSize: 15, lineHeight: 20, marginBottom: 6 },
  unitRow: { marginBottom: 3 },
  key: { marginHorizontal: 14, marginBottom: 14, paddingBottom: 6 },
  keyBase: { position: 'absolute', left: 0, right: 0, top: 6, bottom: 0 },
  keyCap: { minHeight: 50, borderWidth: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  keyText: { fontSize: 17 },
});
