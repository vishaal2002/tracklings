import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { clamp, Ink, T, useWide, type Tone } from './base';
import { failing, type KeyOption } from './logic';

const DEPTH = 5.2, BOW = 84, ROW = 92, LOCK = 92;


/**
 * Compare by what you need. Each option is a key, cut as deep as its specs.
 * Your needs are the pins. A key turns only when every pin fits.
 */
export function KeyCompare({ options, criteria, needs, onNeeds, tone }: { options: KeyOption[]; criteria: string[]; needs: number[]; onNeeds: (needs: number[]) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const cw = (w - BOW - 14) / criteria.length;
  const set = useCallback((i: number, v: number) => { feel.tick(); onNeeds(needs.map((n, k) => (k === i ? v : n))); }, [needs, onNeeds]);
  return (
    <View onLayout={onLayout}>
      {w > 0 && <>
        <View style={{ height: LOCK + 62 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 44, borderRadius: 14, backgroundColor: tone.ink }} />
          <T s={16} b c={tone.field} style={{ position: 'absolute', left: 14, top: 11 }}>You need</T>
          {criteria.map((c, i) => <Pin key={c} i={i} label={c} left={BOW + i * cw} w={cw} need={needs[i]!} onSet={set} tone={tone} />)}
        </View>
        {options.map((o) => <OneKey key={o.id} option={o} needs={needs} criteria={criteria} w={w} cw={cw} tone={tone} />)}
      </>}
    </View>
  );
}

function Pin({ i, label, left, w, need, onSet, tone }: { i: number; label: string; left: number; w: number; need: number; onSet: (i: number, v: number) => void; tone: Tone }) {
  const y = useSharedValue(need * 6), y0 = useSharedValue(0), seen = useSharedValue(need), held = useSharedValue(0);
  useEffect(() => { if (!held.get()) y.set(withSpring(need * 6, { duration: 320, dampingRatio: 0.6 })); }, [need, y, held]);
  const pan = usePanGesture({
    minDistance: 2,
    onBegin: () => { 'worklet'; y0.set(y.get()); held.set(1); },
    onUpdate: (e) => { 'worklet'; y.set(clamp(y0.get() + e.translationY, 0, 60)); const v = Math.round(y.get() / 6); if (v !== seen.get()) { seen.set(v); scheduleOnRN(onSet, i, v); } },
    onFinalize: () => { 'worklet'; held.set(0); y.set(withSpring(seen.get() * 6, { duration: 300, dampingRatio: 0.5 })); },
  });
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <GestureDetector gesture={pan}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={`${label} needed`} accessibilityValue={{ min: 0, max: 10, now: need }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onSet(i, clamp(need + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 0, 10))}
        style={{ position: 'absolute', left, top: 0, width: w, height: LOCK + 62, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: 8, width: 22, height: 28, borderRadius: 6, backgroundColor: tone.soft }} />
        <Animated.View style={[{ position: 'absolute', top: 14 }, drop]}><Svg width={22} height={48}><Path d="M0 6a6 6 0 0 1 6-6h10a6 6 0 0 1 6 6v28L11 48L0 34Z" fill={tone.prop} /><Rect x={6} y={10} width={10} height={3} rx={1.5} fill={tone.field} /><Rect x={6} y={16} width={10} height={3} rx={1.5} fill={tone.field} /></Svg></Animated.View>
        <T s={14} c={tone.ink} lines={1} style={{ position: 'absolute', top: LOCK + 36, width: w, textAlign: 'center' }}>{label}</T>
      </View>
    </GestureDetector>
  );
}

function OneKey({ option, needs, criteria, w, cw, tone }: { option: KeyOption; needs: number[]; criteria: string[]; w: number; cw: number; tone: Tone }) {
  const bad = failing(option.specs, needs), fits = bad.length === 0;
  const turn = useSharedValue(fits ? 1 : 0), jam = useSharedValue(0);
  useEffect(() => {
    turn.set(withSpring(fits ? 1 : 0, { duration: 620, dampingRatio: 0.45 }));
    if (!fits) jam.set(withSequence(withTiming(1, { duration: 50 }), withTiming(-1, { duration: 60 }), withDelay(10, withSpring(0, { duration: 280, dampingRatio: 0.4 }))));
  }, [fits, bad.length, turn, jam]);
  const blade = useAnimatedStyle(() => ({ transform: [{ translateX: jam.get() * 4 + turn.get() * 5 }] }));
  const bow = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 90}deg` }] }));
  // The blade's top edge: a V cut at every pin, as deep as the spec is good.
  const top = 10, mid = 34;
  let d = `M${mid} ${top}`;
  option.specs.forEach((s, i) => { const c = BOW + (i + 0.5) * cw, r = Math.min(cw / 2 - 2, 9 + s * 1.3); d += `H${c - r}L${c} ${top + 3 + s * DEPTH}L${c + r} ${top}`; });
  d += `H${w - 22}L${w - 6} ${top + 26}L${w - 22} ${top + 62}H${mid}Z`;
  return (
    <Animated.View accessible accessibilityLabel={`${option.name}. ${fits ? 'Meets everything you need' : `Falls short on ${bad.map((i) => criteria[i]).join(' and ')}`}`} style={[{ height: ROW + 14 }, blade]}>
      <Ink w={w} h={ROW}>
        <Path d={d} fill={fits ? tone.prop : tone.soft} />
        {needs.map((n, i) => { const c = BOW + (i + 0.5) * cw, over = n > option.specs[i]!; return n > 0 && <Path key={i} d={`M${c - 7} ${top - 8}H${c + 7}V${top - 4 + n * DEPTH}L${c} ${top + 5 + n * DEPTH}L${c - 7} ${top - 4 + n * DEPTH}Z`} fill={over ? tone.ink : fits ? tone.soft : tone.field} opacity={1} />; })}
      </Ink>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: top - 4, width: 70, height: 70 }, bow]}>
        <Svg width={70} height={70}><Circle cx={35} cy={35} r={35} fill={fits ? tone.prop : tone.soft} /><Rect x={29} y={8} width={12} height={17} rx={6} fill={tone.field} /></Svg>
      </Animated.View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 84, right: 30, top: top + 63 }}>
        <T s={15} c={tone.ink} lines={1}><T s={15} b c={tone.ink}>{option.name}</T>{fits ? '  fits' : `  short on ${bad.map((i) => criteria[i]!.toLowerCase()).join(', ')}`}</T>
      </View>
    </Animated.View>
  );
}
