import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { Art } from '../character/art';
import Animated, { SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';

/* Phone tilt ------------------------------------------------------------- */

type Tilt = { x: SharedValue<number>; y: SharedValue<number> };
const TiltContext = createContext<Tilt | null>(null);

/**
 * Wrap your screen in this once and every card gains depth as the phone tilts.
 * One sensor feeds them all. Without it, cards still respond to touch.
 */
export function TracklingsDepth({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return reduced ? <>{children}</> : <TiltSource>{children}</TiltSource>;
}
function TiltSource({ children }: { children: ReactNode }) {
  const g = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  const rest = useSharedValue<number | null>(null);
  const x = useSharedValue(0), y = useSharedValue(0);
  useAnimatedReaction(() => ({ gx: (g.sensor.get().x ?? 0) / 5, gy: (g.sensor.get().y ?? 0) / 5 }), ({ gx, gy }) => {
    // However you hold the phone becomes "level", slowly.
    const was = rest.get() ?? gy;
    rest.set(was + (gy - was) * 0.02);
    const nx = Math.max(-1, Math.min(1, gx)), ny = Math.max(-1, Math.min(1, gy - was));
    // A hand is never perfectly still. Ignoring the tremble lets every card come to rest.
    if (Math.abs(nx - x.get()) > 0.03) x.set(nx);
    if (Math.abs(ny - y.get()) > 0.03) y.set(ny);
  });
  const value = useMemo(() => ({ x, y }), [x, y]);
  return <TiltContext.Provider value={value}>{children}</TiltContext.Provider>;
}
export const useTilt = () => useContext(TiltContext);

/** 1 while a deck is scrolling. Cards hold still, so the scroll gets every frame. */
export const ScrollingContext = createContext<SharedValue<number> | null>(null);

/* Inside one card -------------------------------------------------------- */

export type Peek = { headline: string; detail?: string; value?: string; unit?: string } | null;
export type Handlers = {
  /** Parking and Cooking: the person turned the dial. Minutes can be negative when cooking. */
  onAddTime?: (minutes: number) => void;
  /** Charging: the person dragged the limit line. */
  onSetTarget?: (percent: number) => void;
  /** Focus: the flame was snuffed out (true) or lit again (false). */
  onPause?: (paused: boolean) => void;
  /** Water: a glass was poured, in ml. Medicine: a dose was popped, always 1. */
  onLog?: (amount: number) => void;
};
export type Stage = {
  /** -1 to 1. Touch and phone tilt combined. */
  leanX: SharedValue<number>;
  leanY: SharedValue<number>;
  /** Finger position in the card, for eyes to follow. */
  touchX: SharedValue<number>;
  touchY: SharedValue<number>;
  touching: SharedValue<number>;
  /** 1 while the card is on screen. Loops stop when it isn't. */
  awake: SharedValue<number>;
  /** Briefly replaces the words under the scene, for example "+15 min". */
  peek: (p: Peek) => void;
  handlers: Handlers;
  /** Your own character, if you gave one. */
  art?: Art;
  reduced: boolean;
  /** Off when the card has an `onPress`: a tap anywhere then opens the card. Holds and drags still play. */
  taps: boolean;
};
export const StageContext = createContext<Stage | null>(null);
export function useStage(): Stage {
  const s = useContext(StageContext);
  if (!s) throw new Error('Tracklings scenes must be rendered inside an TracklingsCard.');
  return s;
}

/** A plane of the scene. Positive depth is closer to you, so it moves further. */
export function Layer({ depth, thud, kick = 0, style, children }: { depth: number; thud?: SharedValue<number>; kick?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { leanX, leanY } = useStage();
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: leanX.get() * depth }, { translateY: leanY.get() * depth * 0.5 - (thud ? thud.get() * kick : 0) }],
  }));
  return <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, style, move]}>{children}</Animated.View>;
}
