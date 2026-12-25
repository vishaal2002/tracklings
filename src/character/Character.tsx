import { memo, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { scheduleOnUI } from 'react-native-worklets';
import type { Field, KitId, Mood, Status } from '../core/types';
import { EASE_OUT } from '../parts/motion';
import { ART, FACE, type Art, type Shape } from './art';
import { tonesFor } from './tones';

/** Each mood moves the whole body, not only the face: [lean in degrees, stretch]. */
const POSE: Record<Mood, [lean: number, stretch: number]> = {
  calm: [0, 1], busy: [4, 1], alert: [0, 1.07], happy: [-3, 1.03], worried: [-5, 0.96], out: [-9, 0.9],
};

type Props = {
  kit: KitId; mood: Mood; status?: Status; size: number;
  /** Colours, if they differ from the kit's own. */
  paint?: Field;
  /** Your own drawing. */
  art?: Art;
  /** Keep the body level, for example inside a wheel. */
  still?: boolean;
  /** Loose parts lag by this many points. */
  loose?: SharedValue<number>;
  /** Where the eyes look, -1 to 1. */
  lookX?: SharedValue<number>;
  lookY?: SharedValue<number>;
  blinks?: boolean;
  /** 0 while off screen, so nobody blinks unseen. */
  awake?: SharedValue<number>;
};

/** Neighbours of one colour become one path. On Android every path costs time on its first paint. */
function joined(list: Shape[]): Shape[] {
  const out: Shape[] = [];
  for (const s of list) {
    const last = out[out.length - 1];
    if (last && last.tone === s.tone) out[out.length - 1] = { ...last, d: `${last.d} ${s.d}` };
    else out.push(s);
  }
  return out;
}

function Shapes({ size, list, tones }: { size: number; list: Shape[]; tones: Record<string, string> }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {joined(list).map((s, i) => <Path key={i} d={s.d} fill={tones[s.tone]} />)}
    </Svg>
  );
}

export const Character = memo(function Character({ kit, mood, status = 'live', paint, art = ART[kit], size, still, loose, lookX, lookY, blinks, awake }: Props) {
  const { shapes, face, behind = 0, onTop = [] } = art;
  const t = tonesFor(kit, status, paint);
  const reduced = useReducedMotion();
  const [leanTo, stretchTo] = still ? [0, 1] : POSE[mood];
  const lean = useSharedValue(leanTo);
  const stretch = useSharedValue(stretchTo);
  const lids = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    lean.set(withSpring(leanTo, { duration: 500, dampingRatio: 0.6 }));
    stretch.set(withSequence(withTiming(0.86, { duration: 100, easing: EASE_OUT }), withSpring(stretchTo, { duration: 560, dampingRatio: 0.45 })));
    // Close the eyes as the expression changes, so one face never pops into another.
    lids.set(withSequence(withTiming(0.1, { duration: 60 }), withTiming(1, { duration: 130, easing: EASE_OUT })));
  }, [leanTo, stretchTo, mood, lean, stretch, lids]);

  const open = mood !== 'happy' && mood !== 'out';
  useEffect(() => {
    if (!blinks || reduced || !open) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        const twice = Math.random() < 0.25;
        scheduleOnUI(() => {
          'worklet';
          if (awake && awake.get() === 0) return;
          const shut = withTiming(0.08, { duration: 70 }), wide = withTiming(1, { duration: 120 });
          lids.set(twice ? withSequence(shut, wide, withDelay(60, shut), wide) : withSequence(shut, wide));
        });
        next();
      }, 2600 + Math.random() * 3800);
    };
    next();
    return () => clearTimeout(timer);
  }, [blinks, reduced, open, lids, awake]);

  const pose = useAnimatedStyle(() => ({
    transform: [{ rotate: `${lean.get()}deg` }, { scaleX: 2 - stretch.get() }, { scaleY: stretch.get() }],
  }));
  const lag = useAnimatedStyle(() => ({ transform: [{ translateY: loose ? loose.get() : 0 }] }));
  const reach = size * 0.05;
  const look = useAnimatedStyle(() => ({
    transform: [{ translateX: (lookX ? lookX.get() : 0) * reach }, { translateY: (lookY ? lookY.get() : 0) * reach * 0.8 }, { scaleY: lids.get() }],
  }));

  return (
    <Animated.View style={[{ width: size, height: size, transformOrigin: '50% 92%' }, pose]}>
      {behind > 0 && <Animated.View style={[StyleSheet.absoluteFill, lag]}><Shapes size={size} list={shapes.slice(0, behind)} tones={t} /></Animated.View>}
      <View style={StyleSheet.absoluteFill}><Shapes size={size} list={shapes.filter((_, i) => i >= behind && !onTop.includes(i))} tones={t} /></View>
      {onTop.length > 0 && <Animated.View style={[StyleSheet.absoluteFill, lag]}><Shapes size={size} list={onTop.map((i) => shapes[i]!)} tones={t} /></Animated.View>}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${face.x}% ${face.y - 3}%` }, look]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <G x={face.x} y={face.y} scale={face.s}>
            {(['line', 'fill', 'glint'] as const).map((kind) => {
              const d = FACE[mood].filter((m) => (m.kind === 'line' || m.kind === 'glint' ? m.kind : 'fill') === kind).map((m) => m.d).join(' ');
              if (!d) return null;
              return kind === 'line'
                ? <Path key={kind} d={d} fill="none" stroke={t.mark} strokeWidth={3.4} strokeLinecap="round" />
                : <Path key={kind} d={d} fill={kind === 'glint' ? '#FFFFFF' : t.mark} />;
            })}
          </G>
        </Svg>
      </Animated.View>
    </Animated.View>
  );
});
