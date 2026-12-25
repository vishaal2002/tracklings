import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Kinetic } from '../parts/Kinetic';
import { clamp, Ink, useFont, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const POST = 34, CARD = 82, NOTCH = 30, H = 300;
export type Snooze = { label: string; minutes: number };

/** Pull a reminder back on its bands. The further you pull, the later it comes back. Let go and it's off. */
export function SnoozeSling({ choices, away, onSnooze, title, tone, children }: { choices: Snooze[]; away: boolean; onSnooze: (s: Snooze) => void; title: string; tone: Tone; children: ReactNode }) {
  const [w, onLayout] = useWide();
  const y = useSharedValue(0), x = useSharedValue(0), band = useSharedValue(0), seen = useSharedValue(0), flown = useSharedValue(0);
  const [pick, setPick] = useState(0);
  const notch = useCallback((n: number) => { if (n) feel.tick(); setPick(n); }, []);
  const launch = useCallback((n: number) => { feel.land(true); onSnooze(choices[n - 1]!); }, [choices, onSnooze]);
  useEffect(() => { if (!away && flown.get()) { flown.set(0); setPick(0); seen.set(0); x.set(0); y.set(-H); y.set(withSpring(0, { duration: 760, dampingRatio: 0.5 })); } }, [away, flown, x, y, seen]);
  const pan = usePanGesture({
    enabled: !away, activeOffsetY: 8, failOffsetX: [-24, 24],
    onUpdate: (e) => {
      'worklet';
      const most = choices.length * NOTCH + 16, d = Math.max(0, e.translationY - 8);
      y.set(d < most ? d : most + (d - most) * 0.15); x.set(e.translationX * 0.35);
      const n = clamp(Math.floor((y.get() + 6) / NOTCH), 0, choices.length);
      if (n !== seen.get()) { seen.set(n); scheduleOnRN(notch, n); }
    },
    onDeactivate: (e) => {
      'worklet';
      const n = seen.get();
      x.set(withSpring(0, { duration: 300, dampingRatio: 1 }));
      if (n > 0 && !e.canceled) { flown.set(1); y.set(withTiming(-H - 40, { duration: 420 - n * 26, easing: Easing.in(Easing.quad) })); scheduleOnRN(launch, n); }
      else { seen.set(0); y.set(withSpring(0, { duration: 520, dampingRatio: 0.4 })); scheduleOnRN(notch, 0); }
    },
  });
  // The bands push the card until it clears the posts. Then they're empty, and they twang.
  useAnimatedReaction(() => flown.get() === 1 && y.get() < 0, (now, was) => { if (now && !was) { flown.set(2); band.set(withSequence(withTiming(-46, { duration: 45 }), withSpring(0, { duration: 1100, dampingRatio: 0.14 }))); } });
  const bands = useAnimatedProps(() => {
    // Under the card while it is held, and a bare twanging line once it has gone.
    const on = flown.get() === 2 ? 0 : 1, b = on ? y.get() + CARD - 14 : band.get(), c = w / 2 + x.get() * on, half = on ? w / 2 - 34 : 0;
    return { d: `M8 ${POST}L${c - half} ${POST + b}${on ? `Q${c} ${POST + b + 16} ${c + half} ${POST + b}` : `Q${c} ${POST + b * 1.3} ${c} ${POST + b}`}L${w - 8} ${POST}`, strokeWidth: 9 - Math.min(5, Math.max(0, y.get()) * 0.03) };
  });
  const card = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${x.get() * 0.12}deg` }] }));
  const words = away ? `${title} is back ${choices[Math.max(0, pick - 1)]!.label.toLowerCase()}` : pick ? choices[pick - 1]!.label : 'Pull back to snooze';
  return (
    <View onLayout={onLayout} style={{ height: H, overflow: 'hidden' }}>
      {w > 0 && <Ink w={w} h={H}><APath animatedProps={bands} stroke={tone.soft} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Circle cx={12} cy={POST} r={11} fill={tone.ink} /><Circle cx={w - 12} cy={POST} r={11} fill={tone.ink} /></Ink>}
      <GestureDetector gesture={pan}>
        <Animated.View accessible accessibilityLabel={title} accessibilityActions={choices.map((c) => ({ name: c.label, label: `Snooze, ${c.label}` }))} onAccessibilityAction={(e) => { const c = choices.find((s) => s.label === e.nativeEvent.actionName); if (c) onSnooze(c); }}
          style={[{ position: 'absolute', left: 26, right: 26, top: POST - 14, height: CARD, borderRadius: 22, backgroundColor: tone.ink, paddingHorizontal: 20, justifyContent: 'center' }, card]}>{children}</Animated.View>
      </GestureDetector>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 14 }}><Kinetic text={words} style={[{ fontSize: 30, lineHeight: 36, color: tone.ink }, useFont(true)]} /></View>
    </View>
  );
}
