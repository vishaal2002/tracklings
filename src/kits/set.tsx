import type { ReactNode } from 'react';
import { View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Field } from '../core/palette';
import type { KitId, KitStates, Moment } from '../core/types';
import { feel } from '../parts/feel';

/** Every scene is this tall. Things stand on FLOOR. */
export const SCENE = 164;
export const FLOOR = 138;
/** Scenery is drawn past the edges, so depth never shows a gap. */
export const BLEED = 24;

export type SceneProps<K extends KitId = KitId> = { m: Moment; s: KitStates[K]; w: number; f: Field; font?: string };

export const at = (left: number, top: number) => ({ position: 'absolute' as const, left, top });
export const APath = Animated.createAnimatedComponent(Path);

/** [left, top, width, height] of the part of the scene a layer covers. */
type Box = [x: number, y: number, width: number, height: number];
/** A full-width strip of the scene, from `y` down to `end`. */
export const band = (w: number, y: number, end = SCENE + BLEED): Box => [-BLEED, y, w + BLEED * 2, end - y];

/** Each layer becomes a bitmap the size of its box, so keep the box tight. */
export function Art({ box: [x, y, width, height], children }: { box: Box; children: ReactNode }) {
  return (
    <View pointerEvents="none" style={at(x, y)}>
      <Svg width={width} height={height} viewBox={`${x} ${y} ${width} ${height}`}>{children}</Svg>
    </View>
  );
}
/** The ground plane, full bleed. A plain view, so it costs no bitmap. */
export const Floor = ({ w, y = FLOOR, fill }: { w: number; y?: number; fill: string }) => <View pointerEvents="none" style={[at(-BLEED, y), { width: w + BLEED * 2, height: SCENE + BLEED - y, backgroundColor: fill }]} />;
export const Dot = ({ x, y, r, fill, opacity }: { x: number; y: number; r: number; fill: string; opacity?: number }) => <View pointerEvents="none" style={[at(x - r, y - r), { width: r * 2, height: r * 2, borderRadius: r, backgroundColor: fill, opacity }]} />;
/** The ground inside an `Art`, when more is drawn on it. */
export const Ground = ({ w, y = FLOOR, fill }: { w: number; y?: number; fill: string }) => <Rect x={-BLEED} y={y} width={w + BLEED * 2} height={SCENE + BLEED - y} fill={fill} />;

/**
 * Where the character stands at the start of each step. Waiting steps share a
 * position, so the plane stays on the ground while people board.
 */
export function journey(s: { step: string; within?: number }, stands: Record<string, number>): number {
  const names = Object.keys(stands);
  const i = Math.max(0, names.indexOf(s.step));
  const here = stands[names[i]!]!, next = stands[names[Math.min(names.length - 1, i + 1)]!]!;
  return here + (next - here) * Math.min(1, Math.max(0, s.within ?? 0));
}

/** A sideways drag that leaves vertical scrolling alone. */
export const SIDE: [number, number] = [-8, 8], UP: [number, number] = [-12, 12];

/** Turns a drag into whole steps, with one haptic for each. */
export function useDetents({ size, min, max, onStep, onEnd }: { size: number; min: number; max: number; onStep: (n: number) => void; onEnd: (n: number) => void }) {
  const drag = useSharedValue(0);
  const count = useSharedValue(0);
  const gesture = usePanGesture({
    activeOffsetX: SIDE, failOffsetY: UP,
    onUpdate: (e) => {
      'worklet';
      const lo = min * size, hi = max * size;
      const d = e.translationX;
      drag.set(d < lo ? lo + (d - lo) * 0.2 : d > hi ? hi + (d - hi) * 0.2 : d);
      const n = Math.max(min, Math.min(max, Math.round(d / size)));
      if (n !== count.get()) { count.set(n); scheduleOnRN(onStep, n); scheduleOnRN(feel.tick); }
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(onEnd, count.get());
      count.set(0);
      drag.set(withSpring(0, { duration: 420, dampingRatio: 0.65 }));
    },
  });
  return { drag, gesture };
}
