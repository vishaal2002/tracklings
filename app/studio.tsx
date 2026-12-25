import { useCallback, useEffect, type ReactNode } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { FIELDS, paint, type KitId, type KitStates } from '../src';
import { mix } from '../src/core/palette';
import { feel } from '../src/parts/feel';
import { FONTS, useRoom } from './controls';
import { NAMES } from './samples';

export type Design = { size: 'card' | 'row' | 'chip'; color: string | null; radius: number; night: boolean };
export const PLAIN: Design = { size: 'card', color: null, radius: 34, night: false };

export const TINS: [string, string][] = [['#0A5CFF', 'Blue'], ['#17181C', 'Black'], ['#00A878', 'Green'], ['#FFD400', 'Yellow'], ['#FF4B33', 'Red'], ['#EADCFB', 'Lilac']];
export const CORNERS: [number, string][] = [[34, 'Round'], [16, 'Soft'], [0, 'Square']];
const SIZES: [Design['size'], string][] = [['card', 'Card'], ['row', 'Row'], ['chip', 'Chip']];

/** The props someone would write to get the card they're looking at. */
export function codeFor(kit: KitId, state: KitStates[KitId], d: Design): string {
  const lines = Object.entries(state).filter(([k, v]) => v != null && !(k === 'status' && v === 'live')).map(([k, v]) =>
    k === 'startedAt' || k === 'endsAt' ? `${k}={${k}}` : typeof v === 'string' ? `${k}="${v}"` : typeof v === 'number' ? `${k}={${Math.round(v * 100) / 100}}` : v === true ? k : `${k}={${JSON.stringify(v)}}`);
  if (d.size !== 'card') lines.push(`size="${d.size}"`);
  if (d.color) lines.push(`colors={{ field: '${d.color}' }}`);
  if (d.radius !== PLAIN.radius) lines.push(`radius={${d.radius}}`);
  if (d.night) lines.push('scheme="dark"');
  return `<${NAMES[kit]}\n${lines.map((l) => `  ${l}`).join('\n')}\n/>`;
}

export function Studio({ kit, state, design, onChange }: { kit: KitId; state: KitStates[KitId]; design: Design; onChange: (d: Design) => void }) {
  const room = useRoom();
  const code = codeFor(kit, state, design);
  const set = (part: Partial<Design>) => onChange({ ...design, ...part });
  return (
    <View style={styles.studio}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: room.ink }]}>Make it yours</Text>
        <Lamp on={!design.night} onPress={() => set({ night: !design.night })} />
      </View>
      <View style={styles.tins}>
        <Tin color={FIELDS[kit].field} label="Original" on={design.color === null} onPress={() => set({ color: null })} />
        {TINS.map(([c, name]) => <Tin key={c} color={c} label={name} on={design.color === c} onPress={() => set({ color: c })} />)}
      </View>
      <View style={styles.picks}>
        <View style={styles.group}>
          {SIZES.map(([id, label]) => (
            <Pick key={id} label={label} on={design.size === id} onPress={() => set({ size: id })}>
              <View style={{ width: id === 'chip' ? 20 : 34, height: id === 'card' ? 26 : 12, borderRadius: id === 'card' ? 6 : 6, backgroundColor: room.ink }} />
            </Pick>
          ))}
        </View>
        <View style={styles.group}>
          {CORNERS.map(([r, label]) => (
            <Pick key={r} label={label} on={design.radius === r} onPress={() => set({ radius: r })}>
              <Svg width={28} height={28}><Path d={r === 34 ? 'M3 26V20A17 17 0 0 1 20 3H26' : r === 16 ? 'M3 26V11A8 8 0 0 1 11 3H26' : 'M3 26V3H26'} stroke={room.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="miter" fill="none" /></Svg>
            </Pick>
          ))}
        </View>
      </View>
      <View style={[styles.code, { backgroundColor: mix(room.paper, room.ink, 0.07) }]}>
        <Text selectable maxFontSizeMultiplier={1.4} style={[styles.mono, { color: room.ink }]}>{code}</Text>
        <Text accessibilityRole="button" onPress={() => { feel.pickUp(); void Share.share({ message: code }); }} style={[styles.share, { color: room.ink }]}>Share this code</Text>
      </View>
    </View>
  );
}

/** One tap, one spring. Everything you can choose here is built on it. */
function usePress(onPress: () => void) {
  const down = useSharedValue(0);
  const go = useCallback(() => { feel.tick(); onPress(); }, [onPress]);
  const tap = useTapGesture({
    onBegin: () => { 'worklet'; down.set(withTiming(1, { duration: 70 })); },
    onActivate: () => { 'worklet'; scheduleOnRN(go); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 360, dampingRatio: 0.4 })); },
  });
  return { down, tap };
}

/** A paint tin. The lid pops off the one you're using. */
export function Tin({ color, label, on, onPress }: { color: string; label: string; on: boolean; onPress: () => void }) {
  const room = useRoom(), f = paint(color);
  const { down, tap } = usePress(onPress);
  const open = useSharedValue(on ? 1 : 0);
  useEffect(() => { open.set(withSpring(on ? 1 : 0, { duration: on ? 620 : 300, dampingRatio: on ? 0.42 : 1 })); }, [on, open]);
  const lid = useAnimatedStyle(() => ({ transform: [{ translateY: -open.get() * 11 + down.get() * 2 }, { translateX: open.get() * 5 }, { rotate: `${open.get() * 16}deg` }] }));
  const can = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - down.get() * 0.1 }] }));
  const metal = mix(room.paper, room.ink, 0.24);
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress} style={styles.tin}>
        <Animated.View style={[{ transformOrigin: '50% 100%' }, can]}>
          <Svg width={40} height={38} viewBox="0 0 40 38">
            <Path d="M2 4H38V32a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5Z" fill={f.field} stroke={mix(room.paper, room.ink, 0.16)} strokeWidth={1.5} />
            <Path d="M2 4H38V9H33q-1 9-4.5 9t-4-9H2Z" fill={f.soft} />
          </Svg>
          <Animated.View style={[styles.lid, { backgroundColor: metal }, lid]} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

export function Pick({ label, on, onPress, children }: { label: string; on: boolean; onPress: () => void; children: ReactNode }) {
  const room = useRoom();
  const { down, tap } = usePress(onPress);
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => { lift.set(withSpring(on ? 1 : 0, { duration: 420, dampingRatio: 0.55 })); }, [on, lift]);
  const seat = useAnimatedStyle(() => ({ opacity: Math.min(1, lift.get() * 2), transform: [{ scale: 0.7 + lift.get() * 0.3 }] }));
  const glyph = useAnimatedStyle(() => ({ opacity: 0.45 + Math.min(1, lift.get()) * 0.55, transform: [{ scale: 1 - down.get() * 0.12 }] }));
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress} style={styles.pick}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 16, backgroundColor: mix(room.paper, room.ink, 0.1) }, seat]} />
        <Animated.View style={[styles.glyph, glyph]}>{children}</Animated.View>
        <Text maxFontSizeMultiplier={1.2} style={[styles.pickText, { color: room.ink }, on && { fontFamily: FONTS.bold }]}>{label}</Text>
      </View>
    </GestureDetector>
  );
}

/** Pull the cord to turn the room's light off. */
export function Lamp({ on, onPress }: { on: boolean; onPress: () => void }) {
  const room = useRoom();
  const swing = useSharedValue(0);
  const flip = useCallback(() => { swing.set(withSequence(withTiming(1, { duration: 90 }), withSpring(0, { duration: 1200, dampingRatio: 0.2 }))); onPress(); }, [swing, onPress]);
  const { down, tap } = usePress(flip);
  const hang = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get() * 13}deg` }] }));
  const cord = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 7 }] }));
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="switch" accessibilityState={{ checked: !on }} accessibilityLabel="Dark mode" accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress} style={styles.lamp}>
        <Animated.View style={[{ width: 60, height: 60, transformOrigin: '50% 0%' }, hang]}>
          <Animated.View style={[{ position: 'absolute' }, cord]}><Svg width={60} height={60}><Path d="M42 24V46" stroke={room.quiet} strokeWidth={2.5} /><Circle cx={42} cy={48} r={4} fill={room.ink} /></Svg></Animated.View>
          <Svg width={60} height={60}>
            <Path d="M30 0V8" stroke={room.ink} strokeWidth={3} />
            <Circle cx={30} cy={33} r={8} fill={on ? '#FFC93C' : room.line} />
            <Path d="M20 8H40L52 32H8Z" fill={room.ink} strokeLinejoin="round" stroke={room.ink} strokeWidth={4} />
          </Svg>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  studio: { gap: 14, paddingTop: 22 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  title: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4, flexShrink: 1 },
  tins: { flexDirection: 'row', justifyContent: 'space-between' },
  tin: { height: 64, minWidth: 44, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 },
  lid: { position: 'absolute', left: -2, right: -2, top: 0, height: 7, borderRadius: 3 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  group: { flexDirection: 'row' },
  pick: { width: 58, minHeight: 68, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 7 },
  glyph: { height: 36, alignItems: 'center', justifyContent: 'center' },
  pickText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 18 },
  code: { borderRadius: 24, padding: 18, paddingBottom: 6 },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13, lineHeight: 20 },
  share: { fontFamily: FONTS.bold, fontSize: 16, paddingVertical: 14, textDecorationLine: 'underline', alignSelf: 'flex-start' },
  lamp: { width: 60, height: 64 },
});
