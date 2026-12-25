import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useSharedValue, withSpring } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';
import { Kinetic } from '../parts/Kinetic';
import { clamp, Ink, over, T, useFont, useWide, type Tone } from './base';
import { heft } from './logic';

const APath = Animated.createAnimatedComponent(Path);

/** Slide to pay, where the amount has weight. Small sums flick across. Big ones have to be pushed. */
export function HeavyPay({ amount, label, light, heavy, paid, onPay, tone }: { amount: number; label: string; light: number; heavy: number; paid: boolean; onPay: () => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const k = heft(amount, light, heavy), mass = 1 + k * 11;
  const bw = 84 + k * 62 + label.length * 3, bh = 50 + k * 44, H = 176, plank = 118, end = w - bw - 4;
  const x = useSharedValue(4), v = useSharedValue(0), aim = useSharedValue(4), held = useSharedValue(0), x0 = useSharedValue(0), across = useSharedValue(0), load = useSharedValue(k), bumped = useSharedValue(0);
  useEffect(() => { load.set(withSpring(k, { duration: 620, dampingRatio: 0.3 })); }, [k, load]);
  const pay = useCallback(() => { feel.done(); onPay(); }, [onPay]);
  const bump = useCallback(() => feel.land(k > 0.5), [k]);
  const engine = useRef<{ setActive: (on: boolean) => void } | null>(null);
  const stop = useCallback(() => engine.current?.setActive(false), []);
  const go = useCallback(() => engine.current?.setActive(true), []);
  const body = useFrameCallback((f) => {
    // Already paid, or already on its way back. Leave it to the spring.
    if (across.get() || (bumped.get() && !held.get())) { scheduleOnRN(stop); return; }
    const dt = Math.min(32, f.timeSincePreviousFrame ?? 16) / 1000;
    let a: number;
    if (held.get()) a = (90 * (aim.get() - x.get()) - 14 * v.get()) / (mass * 0.12 + 0.12);
    else a = -(1.1 + mass * 1.2) * v.get();
    v.set(v.get() + a * dt);
    let next = x.get() + v.get() * dt;
    if (next <= 4) { next = 4; if (v.get() < 0) v.set(-v.get() * 0.18); }
    if (next >= end && !across.get()) { across.set(1); next = end; v.set(0); scheduleOnRN(pay); }
    x.set(Math.min(end, next));
    if (!held.get() && !across.get() && Math.abs(v.get()) < 14) { v.set(0); if (x.get() > 5 && !bumped.get()) { bumped.set(1); x.set(withSpring(4, { duration: 700 + mass * 40, dampingRatio: 0.85 })); } scheduleOnRN(stop); }
  }, false);
  engine.current = body;
  useEffect(() => { if (!paid) { across.set(0); v.set(0); x.set(withSpring(4, { duration: 600, dampingRatio: 0.8 })); aim.set(4); } }, [paid, amount, across, x, v, aim]);
  const pan = usePanGesture({
    enabled: !paid, minDistance: 2,
    onActivate: () => { 'worklet'; x0.set(x.get()); aim.set(x.get()); held.set(1); bumped.set(0); scheduleOnRN(go); scheduleOnRN(bump); },
    onUpdate: (e) => { 'worklet'; aim.set(x0.get() + e.translationX); },
    onDeactivate: (e) => { 'worklet'; held.set(0); if (!e.canceled) v.set(Math.max(v.get(), e.velocityX / (0.75 + (mass - 1) * 0.55))); },
    onFinalize: () => { 'worklet'; held.set(0); },
  });
  const sag = (at: number) => { 'worklet'; const t = clamp((at - 14) / (w - 28), 0, 1); return (4 + load.get() * 26) * (4 * t * (1 - t)) * 0.75 + load.get() * 6; };
  const beam = useAnimatedProps(() => {
    const c = x.get() + bw / 2, dip = sag(c) + plank, l = clamp(c - bw / 2, 14, w - 14), r = clamp(c + bw / 2, 14, w - 14);
    return { d: `M8 ${plank}C${8 + (l - 8) * 0.6} ${plank} ${l - (l - 8) * 0.3} ${dip} ${l} ${dip}H${r}C${r + (w - 8 - r) * 0.3} ${dip} ${w - 8 - (w - 8 - r) * 0.6} ${plank} ${w - 8} ${plank}` };
  });
  const block = useAnimatedStyle(() => {
    const lean = clamp(v.get() * (0.016 - k * 0.009), -9, 9);
    return { transform: [{ translateX: x.get() }, { translateY: plank - 5 - bh + sag(x.get() + bw / 2) }, { skewX: `${-lean}deg` }] };
  });
  const done = paid ? 'Paid' : k > 0.66 ? 'Push it all the way across' : k > 0.33 ? 'Slide to pay' : 'Flick to pay';
  return (
    <View onLayout={onLayout}>
      <Kinetic text={done} style={[{ fontSize: 26, lineHeight: 32, color: tone.ink }, useFont(true)]} />
      <View style={{ height: H }}>
        {w > 0 && <>
          <Ink w={w} h={H}><Path d={`M4 ${H - 8}L18 ${plank}L32 ${H - 8}ZM${w - 32} ${H - 8}L${w - 18} ${plank}L${w - 4} ${H - 8}Z`} fill={tone.ink} /><APath animatedProps={beam} stroke={tone.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Ink>
          <GestureDetector gesture={pan}>
            <Animated.View accessible accessibilityRole="button" accessibilityLabel={paid ? `${label} paid` : `Pay ${label}`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => !paid && pay()} hitSlop={12} style={[{ position: 'absolute', left: 0, top: 0, width: bw, height: bh, transformOrigin: '50% 100%', alignItems: 'center', justifyContent: 'center' }, block]}>
              <Ink w={bw} h={bh}><Path d={`M${8 + k * 6} 0H${bw - 8 - k * 6}Q${bw - 2 - k * 6} 0 ${bw - 1 - k * 5} 7L${bw} ${bh - 7}Q${bw} ${bh} ${bw - 7} ${bh}H7Q0 ${bh} 0 ${bh - 7}L${1 + k * 5} 7Q${2 + k * 6} 0 ${8 + k * 6} 0Z`} fill={tone.prop} /></Ink>
              <T s={Math.round(20 + k * 10)} b c={over(tone.prop, tone)} lines={1}>{label}</T>
            </Animated.View>
          </GestureDetector>
        </>}
      </View>
    </View>
  );
}
