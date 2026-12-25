import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Ink, over, T, useWide, type Tone } from '../everyday/base';
import { feel } from '../parts/feel';
import { daysIn, pluck, type Stretch } from './logic';
import { drop, neck, usePool } from './pool';

const APath = Animated.createAnimatedComponent(Path);
const ROW = 50, HEAD = 30;

/**
 * Pick a stretch of days by running a finger across them. They melt into one.
 * Tap a day in the middle to pluck it out, so "the 12th to the 20th, but not Sunday" is one drag and one tap.
 */
export function MeltCalendar({ year, month, value, onChange, dayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], label, tone }: {
  year: number; /** 1 to 12 */ month: number; value: Stretch | null; onChange: (s: Stretch | null) => void; dayNames?: string[]; label: (day: number) => string; tone: Tone;
}) {
  const [w, onLayout] = useWide();
  // Weeks start on Monday.
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7, count = new Date(year, month, 0).getDate(), rows = Math.ceil((lead + count) / 7), cw = w / 7;
  const wetDays = value ? daysIn(value) : [], key = `${wetDays.join()}|${year}-${month}`;
  const fill = Array.from({ length: count }, (_, i) => (wetDays.includes(i + 1) ? 1 : 0));
  const pool = usePool(fill, { stiff: 240, damp: 16 });
  useEffect(() => { pool.aim(fill); }, [key]);
  const anchor = useSharedValue(0), last = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0);
  const dayAt = (x: number, y: number) => { 'worklet'; const c = Math.min(6, Math.max(0, Math.floor(x / cw))), r = Math.min(rows - 1, Math.max(0, Math.floor((y - HEAD) / ROW))); return Math.min(count, Math.max(1, r * 7 + c - lead + 1)); };
  const run = useCallback((a: number, b: number) => { feel.tick(); const from = Math.min(a, b), to = Math.max(a, b); onChange({ from, to, except: (value?.except ?? []).filter((d) => d > from && d < to) }); }, [value, onChange]);
  const touch = useCallback((d: number) => {
    if (value && d >= value.from && d <= value.to) { feel.pickUp(); onChange(pluck(value, d)); }
    else { feel.tick(); onChange({ from: d, to: d, except: [] }); }
  }, [value, onChange]);
  const from = value?.from ?? -1, to = value?.to ?? -1;
  const pan = usePanGesture({
    activeOffsetX: [-8, 8], failOffsetY: [-14, 14],
    onBegin: (e) => { 'worklet'; sx.set(e.x); sy.set(e.y); },
    onActivate: () => {
      'worklet';
      const d = dayAt(sx.get(), sy.get());
      // Grab an end and the other end stays put. Anywhere else starts afresh.
      anchor.set(d === from && from !== to ? to : d === to && from !== to ? from : d); last.set(d);
      if (anchor.get() === d) scheduleOnRN(run, d, d);
    },
    onUpdate: (e) => { 'worklet'; const d = dayAt(e.x, e.y); if (d !== last.get()) { last.set(d); scheduleOnRN(run, anchor.get(), d); } },
  });
  const tap = useTapGesture({ onActivate: (e) => { 'worklet'; if (e.y > HEAD) scheduleOnRN(touch, dayAt(e.x, e.y)); } });
  const both = useCompetingGestures(pan, tap);
  const R = Math.min(20, cw / 2 - 1);
  const wet = useAnimatedProps(() => {
    const f = pool.now.get();
    let d = '', dripped = -1;
    for (let i = 0; i < count; i++) {
      const v = f[i]!; if (v < 0.03) continue;
      const c = i + lead, x = (c % 7) * cw + cw / 2, y = HEAD + Math.floor(c / 7) * ROW + ROW / 2, r = R * Math.min(1.15, v);
      d += drop(x, y, r);
      const right = c % 7 < 6 ? f[i + 1] ?? 0 : 0, down = f[i + 7] ?? 0;
      if (right > 0.25) d += neck(x, y, r, x + cw, y, R * Math.min(1.15, right), R * Math.min(1, Math.max(0, Math.min(v, right) * 1.35 - 0.35)));
      // One drip joins each week to the next.
      if (v > 0.5 && down > 0.5 && dripped !== Math.floor(c / 7)) { dripped = Math.floor(c / 7); d += neck(x, y, r, x, y + ROW, R * Math.min(1.15, down), 8 * Math.max(0, Math.min(1, v, down) * 2 - 1)); }
    }
    return { d: d || 'M0 0' };
  });
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={both}>
        <View style={{ height: HEAD + rows * ROW }}>
          {w > 0 && <>
            <Ink w={w} h={HEAD + rows * ROW}><APath animatedProps={wet} fill={tone.prop} /></Ink>
            {dayNames.map((n, i) => <T key={i} s={15} c={tone.ink} style={{ position: 'absolute', left: i * cw, width: cw, textAlign: 'center' }}>{n}</T>)}
            {fill.map((on, i) => {
              const c = i + lead, d = i + 1, out = !!value && d > value.from && d < value.to && !on;
              return <View key={d} pointerEvents="none" accessible accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label(d)} accessibilityHint={out ? 'Left out' : undefined} accessibilityActions={[{ name: 'activate' }, { name: 'until', label: 'Select up to here' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'until' && value ? run(value.from, d) : touch(d))}
                style={{ position: 'absolute', left: (c % 7) * cw, top: HEAD + Math.floor(c / 7) * ROW, width: cw, height: ROW, alignItems: 'center', justifyContent: 'center' }}><T s={18} b={!!on} c={on ? over(tone.prop, tone) : tone.ink} style={out && { textDecorationLine: 'line-through' }}>{d}</T></View>;
            })}
          </>}
        </View>
      </GestureDetector>
    </View>
  );
}
