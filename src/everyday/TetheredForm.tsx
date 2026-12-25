import { useCallback, useEffect, useRef, useState } from 'react';
import { TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture, useCompetingGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Kinetic } from '../parts/Kinetic';
import { mix, over, T, useFont, useWide, type Tone } from './base';

const APath = Animated.createAnimatedComponent(Path);
const ROW = 72, GAP = 10, GUTTER = 46, DROP = 54, KEY = 68;

export type TetherField = { id: string; label: string; value: string; onChange: (v: string) => void; done: boolean; keyboard?: KeyboardTypeOptions };

/**
 * The submit button is tied to every field that isn't finished.
 * Pull it, and the strings go taut and show you what is still holding it back.
 */
export function TetheredForm({ fields, submit, onSubmit, tone }: { fields: TetherField[]; submit: string; onSubmit: () => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const pull = useSharedValue(0), free = useSharedValue(0);
  const inputs = useRef<Record<string, { focus: () => void } | null>>({});
  const missing = fields.filter((f) => !f.done);
  const ready = missing.length === 0;
  const keyTop = fields.length * (ROW + GAP) + DROP;
  const first = missing[0]?.id;

  useEffect(() => { free.set(withSpring(ready ? 1 : 0, { duration: 700, dampingRatio: 0.4 })); if (ready) feel.done(); }, [ready, free]);
  const act = useCallback(() => { if (ready) onSubmit(); else { feel.land(true); if (first) inputs.current[first]?.focus(); } }, [ready, onSubmit, first]);

  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      pull.set(withSequence(withTiming(ready ? 8 : 30, { duration: 110 }), withSpring(0, { duration: 700, dampingRatio: 0.3 })));
      scheduleOnRN(act);
    },
  });
  const drag = usePanGesture({
    minDistance: 6, enabled: !ready,
    onUpdate: (e) => { 'worklet'; const d = Math.max(0, e.translationY); pull.set(d < 24 ? d : 24 + (d - 24) * 0.16); },
    onDeactivate: () => { 'worklet'; pull.set(withSpring(0, { duration: 800, dampingRatio: 0.25 })); scheduleOnRN(act); },
  });
  const both = useCompetingGestures(drag, tap);
  const key = useAnimatedStyle(() => ({ transform: [{ translateY: pull.get() - free.get() * 8 }, { rotate: `${mix(-2.6, 0, free.get()) - pull.get() * 0.05}deg` }] }));
  const bold = useFont(true), regular = useFont();

  return (
    <View onLayout={onLayout} style={{ height: keyTop + KEY + 34 }}>
      {fields.map((f, i) => <Slot key={f.id} top={i * (ROW + GAP)} right={GUTTER} pull={pull} done={f.done} tone={tone}>
        <T s={14} c={tone.ink}>{f.label}</T>
        <TextInput ref={(r: { focus: () => void } | null) => { inputs.current[f.id] = r; }} value={f.value} onChangeText={f.onChange} keyboardType={f.keyboard} accessibilityLabel={`${f.label}${f.done ? '' : ', not finished'}`}
          maxFontSizeMultiplier={1.3} selectionColor={tone.ink} style={[{ fontSize: 20, color: tone.ink, padding: 0, height: 30, outlineWidth: 0 }, f.value ? bold : regular]} />
      </Slot>)}
      {w > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Svg width={w + 20} height={keyTop + KEY + 34}>
            {fields.map((f, i) => <String key={f.id} from={[w - GUTTER, i * (ROW + GAP) + ROW / 2]} to={[w - GUTTER + 8 + (i * (GUTTER - 18)) / Math.max(1, fields.length - 1), keyTop + 6]} pull={pull} done={f.done} color={tone.ink} />)}
          </Svg>
        </View>
      )}
      <GestureDetector gesture={both}>
        <Animated.View accessible accessibilityRole="button" accessibilityLabel={ready ? submit : `${submit}. ${missing.map((f) => f.label).join(', ')} still to fill`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={act}
          style={[{ position: 'absolute', left: 0, right: 0, top: keyTop, height: KEY, borderRadius: 22, backgroundColor: ready ? tone.prop : tone.ink, justifyContent: 'center', paddingHorizontal: 24, transformOrigin: '92% 0%' }, key]}>
          <Kinetic text={ready ? submit : missing.length === 1 ? `Held back by ${missing[0]!.label.toLowerCase()}` : `Held back by ${missing.length} fields`} style={[{ fontSize: 21, lineHeight: 27, color: over(ready ? tone.prop : tone.ink, tone) }, bold]} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function Slot({ top, right, pull, done, tone, children }: { top: number; right: number; pull: SharedValue<number>; done: boolean; tone: Tone; children: React.ReactNode }) {
  // Only the fields still tied to the button feel the tug.
  const tug = useAnimatedStyle(() => {
    const t = done ? 0 : Math.max(0, pull.get() - 14);
    return { transform: [{ translateX: t * 0.55 }, { rotate: `${t * 0.09}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right, top, height: ROW, borderRadius: 18, borderWidth: 3, borderColor: tone.ink, backgroundColor: done ? tone.soft : 'transparent', paddingHorizontal: 16, justifyContent: 'center', transformOrigin: '100% 50%' }, tug]}>
      {children}
    </Animated.View>
  );
}

function String({ from, to, pull, done, color }: { from: [number, number]; to: [number, number]; pull: SharedValue<number>; done: boolean; color: string }) {
  const cut = useSharedValue(done ? 1 : 0);
  useEffect(() => { cut.set(done ? withTiming(1, { duration: 420 }) : withSpring(0, { duration: 500 })); if (done) feel.pickUp(); }, [done, cut]);
  const line = useAnimatedProps(() => {
    const c = cut.get(), taut = Math.min(1, Math.max(0, pull.get()) / 24);
    // Once cut, the loose end drops and winds back into the button.
    const x0 = mix(from[0] + Math.max(0, pull.get() - 14) * 0.55, to[0], c), y0 = mix(from[1], to[1] + pull.get(), c * c);
    const x1 = to[0], y1 = to[1] + pull.get();
    const slack = (1 - taut) * 15 + c * 26 * (1 - c);
    return { d: `M${x0} ${y0}C${x0 + 14 + slack * 0.6} ${y0 + 4} ${x1 + slack} ${mix(y0, y1, 0.45)} ${x1} ${y1}`, strokeWidth: c >= 1 ? 0 : 3.4 - taut * 1.1 };
  });
  return <><APath animatedProps={line} stroke={color} strokeLinecap="round" fill="none" />{!done && <Circle cx={from[0]} cy={from[1]} r={5} fill={color} />}</>;
}
