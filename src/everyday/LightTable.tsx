import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Kinetic } from '../parts/Kinetic';
import { clamp, Ink, T, useFont, useWide, type Tone } from './base';
import { shared, type Free, type Slot } from './logic';

const ROW = 30, EDGE = 34, PADX = 10;

/** Two calendars as two sheets of film. Lay one over the other and light comes through where you're both free. */
export function LightTable({ mine, theirs, name, days, hour, picked, onPick, tone }: { mine: Free; theirs: Free; name: string; days: string[]; hour: (h: number) => string; picked: Slot | null; onPick: (s: Slot | null) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const rows = mine[0]!.length, H = EDGE + rows * ROW + 12, cw = (w - PADX * 2) / days.length;
  const [on, setOn] = useState(false);
  const slots = useMemo(() => shared(mine, theirs), [mine, theirs]);
  const x = useSharedValue(1000), x0 = useSharedValue(0), away = w * 0.7;
  useEffect(() => { if (w) x.set(w * 0.7); }, [w, x]);
  const seat = useCallback((v: boolean) => { if (v) feel.land(false); setOn(v); }, []);
  const lay = useCallback((v: boolean) => { x.set(withSpring(v ? 0 : away, { duration: 460, dampingRatio: 0.75 })); seat(v); if (!v) onPick(null); }, [x, away, seat, onPick]);
  const pan = usePanGesture({
    activeOffsetX: [-8, 8], failOffsetY: [-14, 14],
    onBegin: () => { 'worklet'; x0.set(x.get()); },
    onActivate: () => { 'worklet'; scheduleOnRN(setOn, false); },
    onUpdate: (e) => { 'worklet'; x.set(clamp(x0.get() + e.translationX, -14, away)); },
    onDeactivate: (e) => { 'worklet'; scheduleOnRN(lay, x.get() + e.velocityX * 0.12 < away * 0.5); },
  });
  const film = (free: Free) => {
    let d = `M8 0H${w - 8}Q${w} 0 ${w} 8V${H - 8}Q${w} ${H} ${w - 8} ${H}H8Q0 ${H} 0 ${H - 8}V8Q0 0 8 0Z`;
    free.forEach((day, i) => {
      for (let h = 0; h < day.length; h++) {
        if (!day[h]) continue;
        let n = 1; while (day[h + n]) n++;
        const l = PADX + i * cw + 3, t = EDGE + h * ROW + 2, r = l + cw - 6, b = t + n * ROW - 4;
        d += `M${l + 7} ${t}H${r - 7}Q${r} ${t} ${r} ${t + 7}V${b - 7}Q${r} ${b} ${r - 7} ${b}H${l + 7}Q${l} ${b} ${l} ${b - 7}V${t + 7}Q${l} ${t} ${l + 7} ${t}Z`;
        h += n;
      }
    });
    return d;
  };
  const top = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { rotate: `${x.get() * 0.012}deg` }] }));
  const words = picked ? `${days[picked.day]}, ${hour(picked.hour)}` : on ? `${slots.length} ${slots.length === 1 ? 'hour works' : 'hours work'} for both` : `Lay ${name}'s week over yours`;
  return (
    <View onLayout={onLayout}>
      <Kinetic text={words} style={[{ fontSize: 26, lineHeight: 32, color: tone.ink }, useFont(true)]} />
      <GestureDetector gesture={pan}>
        <View style={{ height: H, marginTop: 12, borderRadius: 14, backgroundColor: tone.prop, overflow: 'hidden' }}>
          {w > 0 && <>
            <Ink w={w} h={H}><Path d={film(mine)} fill={tone.soft} fillRule="evenodd" /></Ink>
            {days.map((d, i) => <T key={d} s={15} b c={tone.ink} style={{ position: 'absolute', left: PADX + i * cw, width: cw, top: 8, textAlign: 'center' }}>{d}</T>)}
            <Animated.View accessible={!on} accessibilityRole="button" accessibilityLabel={`${name}'s week`} accessibilityHint="Lays it over yours" accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => lay(true)} pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: w, height: H }, top]}>
              <Ink w={w} h={H}><Path d={film(theirs)} fill={tone.ink} fillRule="evenodd" /></Ink>
              {on ? days.map((d, i) => <T key={d} s={15} b c={tone.field} style={{ position: 'absolute', left: PADX + i * cw, width: cw, top: 8, textAlign: 'center' }}>{d}</T>) : <T s={15} b c={tone.field} style={{ position: 'absolute', left: PADX + 4, top: 8 }}>{name}</T>}
            </Animated.View>
            {on && slots.map((s) => <Lit key={`${s.day}-${s.hour}`} s={s} cw={cw} chosen={picked?.day === s.day && picked.hour === s.hour} label={`${days[s.day]} ${hour(s.hour)}`} text={hour(s.hour)} onPress={() => { feel.tick(); onPick(s); }} tone={tone} />)}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
function Lit({ s, cw, chosen, label, text, onPress, tone }: { s: Slot; cw: number; chosen: boolean; label: string; text: string; onPress: () => void; tone: Tone }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withSpring(chosen ? 1 : 0, { duration: 360, dampingRatio: 0.5 })); }, [chosen, p]);
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 2), transform: [{ scale: 0.5 + p.get() * 0.5 }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={label} onPress={onPress} hitSlop={{ top: 7, bottom: 7 }} style={{ position: 'absolute', left: PADX + s.day * cw + 3, top: EDGE + s.hour * ROW + 2, width: cw - 6, height: ROW - 4, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', left: 2, right: 2, top: 1, bottom: 1, borderRadius: 7, backgroundColor: tone.field }, mark]} />
      <T s={14} b={chosen} c={chosen ? tone.ink : tone.field}>{text}</T>
    </Pressable>
  );
}
