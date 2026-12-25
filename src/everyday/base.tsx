import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import type { Tone } from './logic';
export { contrast, over, TONES, type Tone } from './logic';

const Fonts = createContext<{ regular?: string; bold?: string }>({});
/** Optional. Give every Everyday component your own fonts. */
export const EverydayFonts = ({ regular, bold, children }: { regular: string; bold: string; children: ReactNode }) =>
  <Fonts.Provider value={{ regular, bold }}>{children}</Fonts.Provider>;
export const useFont = (bold?: boolean): TextStyle => {
  const f = useContext(Fonts);
  return bold ? (f.bold ? { fontFamily: f.bold } : { fontWeight: '700' }) : f.regular ? { fontFamily: f.regular } : {};
};

export function T({ s = 16, b, c, style, children, lines }: { s?: number; b?: boolean; c: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  return <Text maxFontSizeMultiplier={s > 24 ? 1.2 : 1.5} numberOfLines={lines} style={[{ fontSize: s, lineHeight: Math.round(s * 1.25), color: c }, useFont(b), style]}>{children}</Text>;
}

/** Width of whatever it is attached to. Scenes draw once it is known. */
export function useWide(): [number, (e: LayoutChangeEvent) => void] {
  const [w, set] = useState(0);
  return [w, useCallback((e: LayoutChangeEvent) => set(Math.round(e.nativeEvent.layout.width)), [])];
}

/** An SVG that never eats touches. */
export const Ink = ({ w, h, style, children }: { w: number; h: number; style?: StyleProp<ViewStyle>; children: ReactNode }) =>
  <View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}><Svg width={w} height={h}>{children}</Svg></View>;

/** The one plain control: a solid key with travel. */
export function Key({ label, onPress, tone, quiet, style }: { label: string; onPress: () => void; tone: Tone; quiet?: boolean; style?: StyleProp<ViewStyle> }) {
  const down = useSharedValue(0);
  const tap = useTapGesture({
    onBegin: () => { 'worklet'; down.set(withTiming(1, { duration: 60 })); },
    onActivate: () => { 'worklet'; scheduleOnRN(feel.tick); scheduleOnRN(onPress); },
    onFinalize: () => { 'worklet'; down.set(withSpring(0, { duration: 340, dampingRatio: 0.45 })); },
  });
  const cap = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + down.get() * 0.03 }, { scaleY: 1 - down.get() * 0.12 }] }));
  return (
    <GestureDetector gesture={tap}>
      <Animated.View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onPress}
        style={[{ minHeight: 50, borderRadius: 16, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: quiet ? tone.soft : tone.ink, transformOrigin: '50% 100%' }, style, cap]}>
        <T s={17} b c={quiet ? tone.ink : tone.field}>{label}</T>
      </Animated.View>
    </GestureDetector>
  );
}

export const clamp = (v: number, lo: number, hi: number) => { 'worklet'; return Math.min(hi, Math.max(lo, v)); };
export const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
/** Same "random" every time, so nothing reshuffles on re-render. */
export const chance = (i: number, salt = 1) => { 'worklet'; const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };

