import { useEffect } from 'react';
import { Easing, useAnimatedReaction, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/** Curves from Emil Kowalski's animate-expo skill (MIT). */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/**
 * A value that glides to its target on the UI thread and can be redirected mid-flight.
 * It starts at the target, so nothing animates on first render.
 * Reanimated skips the glide when the phone asks for reduced motion.
 */
export function useGlide(target: number, duration = 700, linear = false): SharedValue<number> {
  const v = useSharedValue(target);
  useEffect(() => {
    v.set(withTiming(target, { duration, easing: linear ? Easing.linear : EASE_IN_OUT }));
  }, [target, duration, linear, v]);
  return v;
}

/** Runs `start` (a worklet that returns a repeating animation) only while it's wanted and on screen. */
export function useLoop(on: boolean, awake: SharedValue<number>, start: () => number): SharedValue<number> {
  const v = useSharedValue(0);
  useAnimatedReaction(() => on && awake.get() === 1, (go, was) => { if (go !== was) v.set(go ? start() : withTiming(0)); });
  return v;
}
