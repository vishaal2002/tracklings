import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Mood } from '../core/types';
import { feel } from '../parts/feel';
import { Digits } from '../parts/Digits';
import { Ink, over, T, useFont, useWide, type Tone } from './base';
import { crew } from './logic';
import { Head } from './Face';

const APath = Animated.createAnimatedComponent(Path);
const H = 130, FLOOR = 120, SIZE = 44, ROPE = 88;
export type Side = 'a' | 'b';

/** A two-way poll as a tug of war. Tap a side and you're on the rope, and it moves. */
export function TugPoll({ a, b, votes, mine, onVote, tone }: { a: string; b: string; votes: { a: number; b: number }; mine: Side | null; onVote: (s: Side) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const total = votes.a + votes.b, share = total ? votes.a / total : 0.5;
  // The knot goes toward whoever is pulling harder.
  const goal = (0.5 - share) * w * 0.52;
  const knot = useSharedValue(0), heave = useSharedValue(0);
  useEffect(() => { if (w) knot.set(withSpring(goal, { duration: 1100, dampingRatio: 0.35 })); }, [goal, w, knot]);
  const vote = useCallback((s: Side) => { if (mine === s) return; feel.land(true); heave.set(withSequence(withTiming(s === 'a' ? -1 : 1, { duration: 110 }), withSpring(0, { duration: 900, dampingRatio: 0.22 }))); onVote(s); }, [mine, heave, onVote]);
  const rope = useAnimatedProps(() => { const x = w / 2 + knot.get(), s = Math.abs(heave.get()) * 5; return { d: `M4 ${ROPE + 3}Q${x / 2} ${ROPE + 8 - s} ${x} ${ROPE}Q${(x + w) / 2} ${ROPE + 8 - s} ${w - 4} ${ROPE + 3}` }; });
  const flag = useAnimatedStyle(() => ({ transform: [{ translateX: w / 2 + knot.get() - 13 }, { rotate: `${heave.get() * -14}deg` }] }));
  const bold = useFont(true), pct = Math.round(share * 100), done = mine !== null;
  const tapA = useTapGesture({ onActivate: () => { 'worklet'; scheduleOnRN(vote, 'a'); } }), tapB = useTapGesture({ onActivate: () => { 'worklet'; scheduleOnRN(vote, 'b'); } });
  const side = (s: Side) => {
    const name = s === 'a' ? a : b, n = s === 'a' ? pct : 100 - pct, right = s === 'b';
    return (
      <GestureDetector gesture={right ? tapB : tapA}>
        <View accessible accessibilityRole="button" accessibilityState={{ selected: mine === s }} accessibilityLabel={`${name}${done ? `, ${n} percent` : ''}`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => vote(s)} style={{ flex: 1, paddingTop: H + 8, minHeight: H + 84, alignItems: right ? 'flex-end' : 'flex-start' }}>
          <T s={20} b c={tone.ink} lines={1} style={mine === s && { textDecorationLine: 'underline' }}>{name}</T>
          {done ? <View style={{ flexDirection: 'row', alignItems: 'center', height: 46 }}><Digits value={String(n)} size={38} color={tone.ink} fontFamily={bold.fontFamily} /><T s={26} b c={tone.ink}>%</T></View> : <T s={16} c={tone.ink} style={{ paddingTop: 6 }}>Tap to pull</T>}
        </View>
      </GestureDetector>
    );
  };
  const ca = crew(votes.a, total), cb = crew(votes.b, total);
  const face = (s: Side): Mood => (share === 0.5 ? 'happy' : (s === 'a') === share > 0.5 ? 'happy' : 'worried');
  return (
    <View onLayout={onLayout}>
      {w > 0 && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H }}>
        <Ink w={w} h={H}><Rect x={0} y={FLOOR} width={w} height={5} rx={2.5} fill={tone.ink} /><Rect x={w / 2 - 2.5} y={FLOOR - 12} width={5} height={14} rx={2.5} fill={tone.ink} /></Ink>
        {Array.from({ length: ca }, (_, i) => <Puller key={`a${i}`} i={i} n={ca} side={-1} me={mine === 'a' && i === ca - 1} knot={knot} heave={heave} w={w} mood={face('a')} tone={tone} />)}
        {Array.from({ length: cb }, (_, i) => <Puller key={`b${i}`} i={i} n={cb} side={1} me={mine === 'b' && i === cb - 1} knot={knot} heave={heave} w={w} mood={face('b')} tone={tone} />)}
        <Ink w={w} h={H}><APath animatedProps={rope} stroke={tone.ink} strokeWidth={8} strokeLinecap="round" fill="none" /></Ink>
        <Animated.View style={[{ position: 'absolute', left: 0, top: ROPE - 10, transformOrigin: '50% 30%' }, flag]}><Ink w={26} h={44}><Path d="M2 0H24V34L13 26L2 34Z" fill={tone.prop} /></Ink></Animated.View>
      </View>}
      <View style={{ flexDirection: 'row' }}>{side('a')}{side('b')}</View>
    </View>
  );
}
function Puller({ i, n, side, me, knot, heave, w, mood, tone }: { i: number; n: number; side: 1 | -1; me: boolean; knot: SharedValue<number>; heave: SharedValue<number>; w: number; mood: Mood; tone: Tone }) {
  // Crews squeeze up against the wall when they're winning, so nobody leaves the picture.
  const inn = useSharedValue(0);
  useEffect(() => { inn.set(withSpring(1, { duration: 620, dampingRatio: 0.5 })); }, [inn]);
  const at = useAnimatedStyle(() => {
    const room = side < 0 ? w / 2 + knot.get() : w / 2 - knot.get(), gap = Math.min(SIZE * 0.82, (room - 34 - SIZE) / Math.max(1, n - 1)), from = side < 0 ? w / 2 + knot.get() - 26 - SIZE : w / 2 + knot.get() + 26;
    const lean = 9 + heave.get() * side * 16;
    return { transform: [{ translateX: from + side * i * gap + (1 - inn.get()) * side * 120 }, { translateY: ROPE - SIZE + 6 + (1 - inn.get()) * -30 }, { rotate: `${side * lean}deg` }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: '50% 100%', zIndex: 9 - i }, at]}><Ink w={SIZE} h={90}><Path d={`M16 38L${side < 0 ? 24 : 4} 72M28 38L${side < 0 ? 40 : 20} 72`} stroke={me ? tone.prop : side < 0 ? tone.soft : tone.ink} strokeWidth={7} strokeLinecap="round" /></Ink><Head size={SIZE} mood={me ? 'happy' : mood} skin={me ? tone.prop : side < 0 ? tone.soft : tone.ink} ink={!me && side > 0 ? tone.field : me ? over(tone.prop, tone) : tone.ink} /></Animated.View>;
}
