import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useLongPressGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Actor } from '../character/Actor';
import { useRig } from '../character/rig';
import type { Field } from '../core/palette';
import { feel } from '../parts/feel';
import { EASE_IN_OUT, EASE_OUT, useGlide } from '../parts/motion';
import { Layer, useStage } from '../parts/stage';
import { APath, Art, at, band, BLEED, Dot, Floor, FLOOR, Ground, journey, SCENE, type SceneProps } from './set';

/** A coin on a tightrope between two phones. The rope sags under it, and bounces when it jumps. */
export function Transfer({ m, s, w, f }: SceneProps<'transfer'>) {
  const post = 34, top = 104, size = 76, a = post + 22, b = w - post - 22, dip = 24;
  const x = useGlide(post + (w - post * 2) * journey(s, { started: 0, sent: 0.24, processing: 0.62, received: 1 }), 1000);
  const rig = useRig({ bounce: 0.6, rollRadius: size * 0.42, hop: 640 });
  const done = m.status === 'done';
  const tick = useSharedValue(done ? 1 : 0);
  useEffect(() => { tick.set(done ? withDelay(500, withSpring(1, { duration: 620, dampingRatio: 0.45 })) : withTiming(0, { duration: 140 })); }, [done, tick]);
  const sag = (px: number) => { 'worklet'; const v = Math.min(1, Math.max(0, (px - a) / (b - a))); return 4 * dip * v * (1 - v); };
  const rope = useAnimatedProps(() => {
    const px = Math.min(b - 1, Math.max(a + 1, x.get() + rig.x.get()));
    // Full weight on the rope, then almost none once the coin is in the air.
    const load = Math.max(0.12, Math.min(1.5, 1 + rig.y.get() / 16));
    const y = top + sag(px) * load + rig.thud.get() * 0.5, soft = Math.min(16, px - a, b - px);
    return { d: `M${a} ${top}L${px - soft} ${y - soft * ((y - top) / (px - a))}Q${px} ${y} ${px + soft} ${y - soft * ((y - top) / (b - px))}L${b} ${top}` };
  });
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, tick.get() * 2), transform: [{ scale: tick.get() }] }));
  const mid = w / 2;
  return (
    <>
      <Layer depth={3}>
        <Art box={[mid - 62, 58, 124, SCENE + BLEED - 58]}>
          <Path d={`M${mid - 62} 92L${mid} 58L${mid + 62} 92V102H${mid - 62}Z`} fill={f.soft} opacity={0.55} />
          {[-46, -16, 14].map((dx) => <Rect key={dx} x={mid + dx} y={108} width={20} height={SCENE} rx={3} fill={f.soft} opacity={0.55} />)}
        </Art>
      </Layer>
      <Layer depth={10}>
        {[post, w - post].map((px, i) => (
          <View key={px} pointerEvents="none" style={[at(px - 25, top), { width: 50, height: 90, borderRadius: 12, backgroundColor: f.ink, padding: 5, paddingTop: 7 }]}>
            <View style={{ flex: 1, borderRadius: 8, backgroundColor: f.field, alignItems: 'center', paddingTop: 11 }}>
              {i === 0 || !done ? [22, 14].map((l) => <View key={l} style={{ width: l, height: 4, borderRadius: 2, marginBottom: 5, backgroundColor: f.soft }} />)
                : <Animated.View style={mark}><Svg width={28} height={28} viewBox="0 0 28 28"><Circle cx={14} cy={14} r={14} fill={f.ink} /><Path d="M8 14.5L12.5 19L20.5 10" stroke={f.prop} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></Animated.View>}
            </View>
          </View>
        ))}
        <Svg pointerEvents="none" width={w} height={SCENE} style={at(0, 0)}><APath animatedProps={rope} stroke={f.ink} strokeWidth={4} strokeLinecap="round" fill="none" /></Svg>
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={top - 2} rise={sag} still shadow={false} pivot="middle" />
      </Layer>
    </>
  );
}

/** Your stop, the ride, then where you get off. Tap the cord to ring for the driver. */
export function Transit({ m, s, w, f }: SceneProps<'transit'>) {
  const from = 58, to = w - 58, run = to - from, road = FLOOR;
  const stands = { on_the_way: 0, at_stop: 0.4, on_board: 0.4, next_stop: 0.78, arrived: 1 };
  const x = useGlide(from + run * journey(s, stands), 950);
  const rig = useRig({ bounce: 0.28, hop: 380 });
  const twang = useSharedValue(0), lamp = useSharedValue(0);
  const { hop } = rig;
  const { taps } = useStage();
  const ring = useTapGesture({
    enabled: taps,
    onActivate: () => {
      'worklet';
      scheduleOnRN(feel.land, false);
      twang.set(withSequence(withTiming(1, { duration: 70 }), withSpring(0, { duration: 1100, dampingRatio: 0.18 })));
      lamp.set(withSequence(withTiming(1, { duration: 60 }), withDelay(1500, withTiming(0, { duration: 320 }))));
      hop(0.5);
    },
  });
  const cord = useAnimatedProps(() => ({ d: `M${-BLEED} 6Q${w / 2} ${20 + twang.get() * 26} ${w + BLEED} 6` }));
  const pull = useAnimatedStyle(() => ({ transform: [{ translateY: twang.get() * 13 }] }));
  const glow = useAnimatedStyle(() => ({ opacity: lamp.get(), transform: [{ scale: 0.5 + lamp.get() * 0.5 }] }));
  const town = useAnimatedStyle(() => ({ transform: [{ translateX: (x.get() - from) * -0.12 }] }));
  const waiting = s.step === 'on_the_way' || s.step === 'at_stop';
  const boarded = s.step !== 'on_the_way';
  const marks = [stands.at_stop, stands.next_stop, 1].map((v) => from + run * v);
  const blocks = useMemo(() => {
    const list: { x: number; w: number; h: number }[] = [];
    for (let px = -BLEED, i = 0; px < w + 90; i++) { const bw = 34 + ((i * 29) % 4) * 9; list.push({ x: px, w: bw, h: 40 + ((i * 47) % 6) * 11 }); px += bw + 5; }
    return list;
  }, [w]);
  return (
    <>
      <Layer depth={2}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, town]}>
          <Svg width={w + 90} height={SCENE} viewBox={`0 0 ${w + 90} ${SCENE}`}>
            {blocks.map((b, i) => <Rect key={i} x={b.x} y={road - b.h} width={b.w} height={b.h + 4} rx={4} fill={f.soft} opacity={0.6} />)}
            {blocks.map((b, i) => (i % 2 ? <Path key={i} d={`M${b.x + 9} ${road - b.h + 12}h6M${b.x + 21} ${road - b.h + 12}h6M${b.x + 9} ${road - b.h + 24}h6`} stroke={f.prop} strokeWidth={6} opacity={0.5} /> : null))}
          </Svg>
        </Animated.View>
      </Layer>
      <Layer depth={6}>
        <Art box={[marks[0]! + 38, road - 92, 28, 94]}>
          <Rect x={marks[0]! + 50} y={road - 74} width={4} height={76} fill={f.ink} />
          <Circle cx={marks[0]! + 52} cy={road - 78} r={12} fill={f.ink} /><Rect x={marks[0]! + 46} y={road - 83} width={12} height={9} rx={2.5} fill={f.field} />
        </Art>
        {[0, 1, 2].map((i) => <Rider key={i} i={i} here={waiting && !(boarded && (s.within ?? 0) > 0.25 + i * 0.22)} left={marks[0]! + 64 + i * 17} floor={road} thud={rig.thud} f={f} />)}
      </Layer>
      <Layer depth={10}>
        <Art box={band(w, road)}>
          <Ground w={w} y={road} fill={f.soft} />
          <Path d={`M${-BLEED} ${road + 12}H${w + BLEED}`} stroke={f.ink} strokeWidth={5} />
          {marks.map((px) => <Circle key={px} cx={px} cy={road + 12} r={8} fill={f.field} stroke={f.ink} strokeWidth={4.5} />)}
        </Art>
        <Actor m={m} f={f} rig={rig} size={94} w={w} x={x} floor={road} still />
      </Layer>
      <Layer depth={14}>
        <GestureDetector gesture={ring} touchAction="pan-y">
          <View style={[at(0, 0), { width: w, height: 46 }]}>
            <Svg pointerEvents="none" width={w} height={60} style={StyleSheet.absoluteFill}><APath animatedProps={cord} stroke={f.prop} strokeWidth={3.5} fill="none" /></Svg>
            <Animated.View pointerEvents="none" style={[at(w - 74, 7), { width: 44, height: 30 }, pull]}>
              <Animated.View style={[at(-13, -20), { width: 70, height: 70, borderRadius: 35, backgroundColor: f.prop, opacity: 0 }, glow]} />
              <View style={{ width: 44, height: 30, borderRadius: 9, backgroundColor: f.ink, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: f.field }} />
                <Animated.View style={[{ position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: f.prop }, glow]} />
              </View>
            </Animated.View>
          </View>
        </GestureDetector>
      </Layer>
    </>
  );
}
function Rider({ i, here, left, floor, thud, f }: { i: number; here: boolean; left: number; floor: number; thud: SharedValue<number>; f: Field }) {
  const t = useSharedValue(here ? 1 : 0), tall = 25 + ((i * 7) % 3) * 4;
  useEffect(() => { t.set(withSpring(here ? 1 : 0, { duration: 420, dampingRatio: here ? 0.6 : 1 })); }, [here, t]);
  const stand = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 3), transform: [{ translateX: (1 - t.get()) * -44 }, { translateY: -thud.get() * (0.4 + i * 0.25) }, { scale: 0.4 + t.get() * 0.6 }] }));
  const color = [f.prop, f.ink, f.soft][i];
  return (
    <Animated.View pointerEvents="none" style={[at(left, floor - tall - 13), { width: 14, height: tall + 13, alignItems: 'center', transformOrigin: '50% 100%' }, stand]}>
      <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color, marginBottom: 2 }} />
      <View style={{ width: 14, height: tall, borderTopLeftRadius: 7, borderTopRightRadius: 7, backgroundColor: color }} />
    </Animated.View>
  );
}

/** The curtain opens as the day gets closer. The spotlights follow your finger. */
export function Event({ m, w, f }: SceneProps<'event'>) {
  const stage = useStage();
  const done = m.status === 'done', shut = m.mood === 'out';
  // Always open enough to see who's waiting backstage.
  const open = useGlide(done ? 0.9 : shut ? 0.36 : 0.4 + m.progress * 0.38, done ? 1300 : 900);
  const rig = useRig({ hop: 540 });
  const x = useSharedValue(w / 2);
  const swish = useSharedValue(0), sway = useSharedValue(0);
  const draw = useTapGesture({
    enabled: stage.taps,
    onActivate: () => {
      'worklet';
      scheduleOnRN(feel.pickUp);
      swish.set(withSequence(withTiming(1, { duration: 420, easing: EASE_IN_OUT }), withDelay(160, withTiming(0, { duration: 700, easing: EASE_IN_OUT }))));
      sway.set(withSequence(withTiming(1, { duration: 420, easing: EASE_IN_OUT }), withTiming(-0.7, { duration: 520, easing: EASE_IN_OUT }), withSpring(0, { duration: 1300, dampingRatio: 0.3 })));
    },
  });
  return (
    <>
      <Layer depth={3}>
        <Spot from={w * 0.2} x={x} w={w} color={f.prop} on={!shut} /><Spot from={w * 0.8} x={x} w={w} color={f.prop} on={!shut} />
      </Layer>
      <Layer depth={9}>
        <Art box={band(w, FLOOR - 4)}>
          <Ground w={w} y={FLOOR - 4} fill={f.soft} />
          <Rect x={-BLEED} y={FLOOR - 4} width={w + BLEED * 2} height={5} fill={f.prop} />
          {!shut && <Ellipse cx={w / 2} cy={FLOOR + 10} rx={74} ry={8} fill={f.prop} opacity={0.4} />}
        </Art>
        <Actor m={m} f={f} rig={rig} size={98} w={w} x={x} floor={FLOOR + 8} />
      </Layer>
      <Layer depth={13}>
        <Drape side={-1} open={open} swish={swish} sway={sway} thud={rig.thud} lean={stage.leanX} gesture={draw} w={w} f={f} />
        <Drape side={1} open={open} swish={swish} sway={sway} thud={rig.thud} lean={stage.leanX} w={w} f={f} />
        <Art box={band(w, -BLEED, 24)}>
          {Array.from({ length: Math.ceil((w + BLEED * 2) / 40) }, (_, i) => <Path key={i} d={`M${-BLEED + i * 40} ${-BLEED}h40V8a20 15 0 0 1-40 0Z`} fill={i % 2 ? f.soft : f.prop} />)}
        </Art>
      </Layer>
    </>
  );
}
function Spot({ from, x, w, color, on }: { from: number; x: SharedValue<number>; w: number; color: string; on: boolean }) {
  const stage = useStage();
  const lit = useGlide(on ? 1 : 0, 400);
  const aim = useDerivedValue(() => withSpring(stage.touching.get() ? stage.touchX.get() : x.get() + stage.leanX.get() * w * 0.12, { duration: 620, dampingRatio: 0.8 }));
  const beam = useAnimatedStyle(() => ({ opacity: lit.get() * 0.17, transform: [{ rotate: `${(-Math.atan((aim.get() - from) / 150) * 180) / Math.PI}deg` }] }));
  return <Animated.View pointerEvents="none" style={[at(from - 70, -20), { width: 140, height: 230, transformOrigin: '50% 0%' }, beam]}><Svg width={140} height={230}><Path d="M64 0H76L122 230H18Z" fill={color} /></Svg></Animated.View>;
}
function Drape({ side, open, swish, sway, thud, lean, gesture, w, f }: { side: 1 | -1; open: SharedValue<number>; swish: SharedValue<number>; sway: SharedValue<number>; thud: SharedValue<number>; lean: SharedValue<number>; gesture?: ReturnType<typeof useTapGesture>; w: number; f: Field }) {
  const wide = w / 2 + BLEED, folds = 6, fold = wide / folds, tall = FLOOR + 16;
  const hang = useAnimatedStyle(() => {
    // Squeezing the cloth from its outer edge bunches the folds up, like the real thing.
    const gap = open.get() * (1 - swish.get()) * (w / 2);
    return { transform: [{ scaleX: (wide - gap) / wide }, { skewX: `${(sway.get() * 5 + lean.get() * 1.5) * -side}deg` }, { scaleY: 1 - thud.get() * 0.0015 }] };
  });
  const cloth = useMemo(() => {
    let hem = `M0 0H${wide}V${tall - 6}`;
    for (let i = folds; i > 0; i--) hem += `Q${(i - 0.5) * fold} ${tall + 8} ${(i - 1) * fold} ${tall - 6}`;
    return `${hem}Z`;
  }, [wide, tall, fold]);
  const body = (
    <Animated.View style={[at(side < 0 ? -BLEED : w / 2, 0), { width: wide, height: tall, transformOrigin: side < 0 ? '0% 0%' : '100% 0%' }, hang]}>
      <Svg width={wide} height={tall + 4}>
        <Path d={cloth} fill={f.soft} />
        {Array.from({ length: folds }, (_, i) => <Path key={i} d={`M${(i + 0.62) * fold} 0H${(i + 1) * fold}V${tall - 7}Q${(i + 0.82) * fold} ${tall} ${(i + 0.62) * fold} ${tall + 0.5}Z`} fill={f.field} opacity={0.42} />)}
      </Svg>
    </Animated.View>
  );
  return gesture ? <GestureDetector gesture={gesture} touchAction="pan-y">{body}</GestureDetector> : <View pointerEvents="none" style={StyleSheet.absoluteFill}>{body}</View>;
}

/** A blister pack with today's doses. Hold the next one until it pops. */
export function Medicine({ m, s, w, f }: SceneProps<'medicine'>) {
  const stage = useStage();
  const x = useSharedValue(68);
  const rig = useRig({ hop: 520 });
  const { hop } = rig;
  const doses = Math.max(1, Math.round(s.doses)), shown = Math.min(10, doses);
  const taken = Math.floor(m.progress * shown + 1e-6);
  const cols = shown <= 4 ? shown : Math.ceil(shown / 2), rows = shown <= 4 ? 1 : 2;
  const area = w - 134 - 14, cell = Math.min(rows === 1 ? 62 : 50, (area - 20) / cols);
  const pw = cols * cell + 20, ph = rows * cell + 20;
  const flex = useSharedValue(0);
  const took = useCallback(() => { feel.land(true); stage.handlers.onLog?.(1); }, [stage]);
  const cheer = useCallback(() => { 'worklet'; hop(0.8); }, [hop]);
  const card = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { rotate: `${-4 + rig.thud.get() * 0.3}deg` }, { rotateX: `${flex.get() * 9}deg` }, { translateY: -rig.thud.get() * 0.5 }] }));
  return (
    <>
      <Layer depth={4}><Dot x={w * 0.72} y={74} r={98} fill={f.soft} opacity={0.38} /></Layer>
      <Layer depth={9}><Floor w={w} fill={f.soft} /></Layer>
      <Layer depth={7}>
        <Animated.View style={[at(134 + (area - pw) / 2, 70 - ph / 2), { width: pw, height: ph, borderRadius: 20, backgroundColor: f.prop, padding: 10, flexDirection: 'row', flexWrap: 'wrap' }, card]}>
          {Array.from({ length: shown }, (_, i) => <Blister key={i} taken={i < taken} next={i === taken && m.mood !== 'out'} size={cell} saves={!!stage.handlers.onLog} flex={flex} onPop={took} cheer={cheer} f={f} />)}
        </Animated.View>
      </Layer>
      <Layer depth={13}><Actor m={m} f={f} rig={rig} size={108} w={w} x={x} floor={FLOOR + 4} /></Layer>
    </>
  );
}
function Blister({ taken, next, size, saves, flex, onPop, cheer, f }: { taken: boolean; next: boolean; size: number; saves: boolean; flex: SharedValue<number>; onPop: () => void; cheer: () => void; f: Field }) {
  const out = useSharedValue(taken ? 1 : 0), press = useSharedValue(0);
  useEffect(() => { out.set(taken ? withTiming(1, { duration: 520, easing: EASE_OUT }) : withSpring(0, { duration: 420, dampingRatio: 0.6 })); }, [taken, out]);
  // Holding, not tapping: a dose should never be logged by a stray thumb.
  const hold = useLongPressGesture({
    enabled: next, minDuration: 420, maxDistance: 24,
    onBegin: () => { 'worklet'; press.set(withTiming(1, { duration: 420, easing: Easing.linear })); flex.set(withTiming(1, { duration: 420 })); },
    onActivate: () => {
      'worklet';
      out.set(withTiming(1, { duration: 520, easing: EASE_OUT }));
      if (!saves) out.set(withSequence(withTiming(1, { duration: 520, easing: EASE_OUT }), withDelay(500, withSpring(0, { duration: 420, dampingRatio: 0.6 }))));
      cheer();
      scheduleOnRN(onPop);
    },
    onFinalize: () => { 'worklet'; press.set(withSpring(0, { duration: 320, dampingRatio: 0.45 })); flex.set(withSpring(0, { duration: 600, dampingRatio: 0.35 })); },
  });
  const r = size - 10;
  const pill = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, out.get() - 0.55) * 2.3,
    transform: [{ translateY: -out.get() * 74 }, { rotate: `${out.get() * 210}deg` }, { scaleX: 1 + press.get() * 0.1 }, { scaleY: 1 - press.get() * 0.24 }],
  }));
  const foil = useAnimatedStyle(() => ({ transform: [{ scale: Math.min(1, out.get() * 3) }, { rotate: `${out.get() * 14}deg` }] }));
  return (
    <GestureDetector gesture={hold} touchAction="pan-y">
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: r, height: r, borderRadius: r / 2, backgroundColor: f.field, borderWidth: next ? 3 : 0, borderColor: f.face ?? f.ink }} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, foil]}>
          <Svg width={r} height={r} viewBox="0 0 40 40"><Path d="M20 7L24 14L32 10L29 18L35 22L27 25L28 33L20 28L13 34L13 25L5 22L12 17L9 9L17 13Z" fill={f.face ?? f.ink} /></Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={pill}>
          <Svg width={r * 0.72} height={r * 0.72} viewBox="0 0 40 40">
            <Path d="M10 4H30a8 8 0 0 1 8 8V28a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Z" transform="rotate(45 20 20) scale(0.94 0.6) translate(1.3 13.3)" fill={f.face ?? f.ink} />
            <Path d="M10 4H20V36H10a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Z" transform="rotate(45 20 20) scale(0.94 0.6) translate(1.3 13.3)" fill={f.soft} />
          </Svg>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** Today's water fills the whole card, with an ice cube afloat. Tap the glass to pour another. */
export function Water({ m, s, w, f }: SceneProps<'water'>) {
  const stage = useStage();
  const size = 86, low = SCENE - 26, high = 66;
  const level = useGlide(low + (high - low) * m.progress, 1100);
  const rig = useRig({ float: true, hop: 150 });
  const x = useSharedValue(w * 0.55);
  const slosh = useSharedValue(0), tip = useSharedValue(0), stream = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    slosh.set(withSequence(withTiming(1, { duration: 280 }), withSpring(0, { duration: 1500, dampingRatio: 0.2 })));
  }, [m.progress, slosh]);
  const surface = (px: number) => {
    'worklet';
    const v = px / w - 0.5;
    return level.get() + v * stage.leanX.get() * 24 + Math.sin(v * 7 + slosh.get() * 3) * slosh.get() * 8 + Math.cos(v * 5) * rig.vy.get() * 0.012;
  };
  const shape = (lift: number) => {
    'worklet';
    let d = `M${-BLEED} ${SCENE + BLEED}`;
    for (let i = 0; i <= 18; i++) { const px = -BLEED + ((w + BLEED * 2) * i) / 18; d += `L${px.toFixed(1)} ${(surface(px) + lift).toFixed(1)}`; }
    return `${d}L${w + BLEED} ${SCENE + BLEED}Z`;
  };
  const back = useAnimatedProps(() => ({ d: shape(-5) }));
  const front = useAnimatedProps(() => ({ d: shape(5) }));
  const glass = Math.max(1, s.glassMl ?? 250), saves = !!stage.handlers.onLog;
  const poured = useCallback(() => { feel.land(false); stage.handlers.onLog?.(glass); }, [stage, glass]);
  const pour = useTapGesture({
    enabled: m.mood !== 'out' && (saves || stage.taps),
    onActivate: () => {
      'worklet';
      if (tip.get() > 0.02) return;
      scheduleOnRN(feel.pickUp);
      if (!saves) { tip.set(withSequence(withTiming(0.2, { duration: 160 }), withSpring(0, { duration: 500, dampingRatio: 0.4 }))); return; }
      tip.set(withSequence(withTiming(1, { duration: 340, easing: EASE_IN_OUT }), withDelay(480, withSpring(0, { duration: 640, dampingRatio: 0.7 }))));
      stream.set(0);
      stream.set(withDelay(230, withTiming(2, { duration: 760, easing: Easing.linear }, (over) => { if (over) stream.set(0); })));
      scheduleOnRN(poured);
    },
  });
  const tilt = useAnimatedStyle(() => ({ transform: [{ translateY: tip.get() * -4 }, { rotate: `${tip.get() * 104}deg` }] }));
  const fall = useAnimatedStyle(() => {
    const v = stream.get();
    // Grows down from the lip, then lets go of it.
    return { opacity: v > 0 ? 1 : 0, transform: [{ translateY: Math.max(0, v - 1.3) * 200 }, { scaleY: Math.min(1, v * 2.4) }] };
  });
  const count = Math.min(12, Math.max(1, Math.round(s.goalMl / glass))), filled = m.progress * count + 1e-6;
  return (
    <>
      <Layer depth={5}>
        <Animated.View pointerEvents="none" style={[at(83, 32), { width: 9, height: SCENE, borderRadius: 5, backgroundColor: f.soft, transformOrigin: '50% 0%' }, fall]} />
        <Svg pointerEvents="none" width={w + BLEED * 2} height={SCENE + BLEED} viewBox={`${-BLEED} 0 ${w + BLEED * 2} ${SCENE + BLEED}`} style={at(-BLEED, 0)}><APath animatedProps={back} fill={f.soft} /></Svg>
      </Layer>
      <Layer depth={9}>
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={FLOOR} rise={(px) => { 'worklet'; return surface(px) + size * 0.24 - FLOOR; }} tilt={(px) => { 'worklet'; return stage.leanX.get() * 5 + (surface(px + 20) - surface(px - 20)) * 1.2; }} shadow={false} pivot="middle" />
        <Svg pointerEvents="none" width={w + BLEED * 2} height={SCENE + BLEED} viewBox={`${-BLEED} 0 ${w + BLEED * 2} ${SCENE + BLEED}`} style={at(-BLEED, 0)}><APath animatedProps={front} fill={f.soft} opacity={0.62} /></Svg>
      </Layer>
      <Layer depth={12}>
        <Art box={[w - 46, Math.min(low, high) - 4, 34, Math.abs(high - low) + 8]}>
          {Array.from({ length: count }, (_, i) => {
            const y = low + ((high - low) * (i + 1)) / count, last = i === count - 1;
            return <Rect key={i} x={w - (last ? 44 : 30)} y={y - 2} width={last ? 30 : 16} height={4.5} rx={2.2} fill={f.ink} opacity={i < filled - 1 + 1e-3 || last ? 1 : 0.42} />;
          })}
        </Art>
        <GestureDetector gesture={pour} touchAction="pan-y">
          <Animated.View style={[at(20, 12), { width: 58, height: 64, alignItems: 'center', transformOrigin: '92% 26%' }, tilt]}>
            <Svg width={52} height={60} viewBox="0 0 52 60">
              <Path d="M3 3H49L43 52a6 6 0 0 1-6 5H15a6 6 0 0 1-6-5Z" fill={f.prop} />
              <Path d="M7 18H45L41 49a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4Z" fill={f.soft} />
              <Path d="M3 3H49L43 52a6 6 0 0 1-6 5H15a6 6 0 0 1-6-5Z" stroke={f.ink} strokeWidth={4} strokeLinejoin="round" fill="none" />
            </Svg>
          </Animated.View>
        </GestureDetector>
      </Layer>
    </>
  );
}

/** A staircase of coins, one step for each part of the goal. Tap the pig and a coin jumps out. */
export function Savings({ m, w, f }: SceneProps<'savings'>) {
  const n = 6, high = 10, base = FLOOR + 8, left = 16, gap = (w - left * 2) / n, total = (n * (n + 1)) / 2;
  const earned = Math.floor(m.progress * total + 1e-6);
  const { step, coins } = useMemo(() => {
    let k = 0, rest = earned;
    while (k < n - 1 && rest > k + 1) { rest -= k + 1; k++; }
    return { step: k, coins: Math.min(k + 1, rest) };
  }, [earned]);
  const x = useGlide(left + gap * (step + 0.5), 800);
  const lift = useGlide(coins * high, 800);
  const rig = useRig({ bounce: 0.34, hop: 520 });
  const flip = useSharedValue(0);
  const size = 78;
  const coin = useAnimatedStyle(() => {
    const v = flip.get();
    return { opacity: v > 0 && v < 1 ? 1 : 0, transform: [{ translateX: x.get() + rig.x.get() - 11 }, { translateY: base - lift.get() - size * 0.66 - 4 * 46 * v * (1 - v) }, { scaleX: Math.cos(v * Math.PI * 4) }] };
  });
  const flagX = w - left - gap / 2 + 14, foot = base - n * high;
  return (
    <>
      <Layer depth={-4}><Dot x={w * 0.2} y={40} r={22} fill={f.soft} opacity={0.7} /></Layer>
      <Layer depth={5} thud={rig.thud} kick={0.3}>
        <Art box={[flagX - 42, 18, 46, foot - 10]}><Path d={`M${flagX} ${foot + 3}V22`} stroke={f.ink} strokeWidth={5} strokeLinecap="round" /><Path d={`M${flagX} 22H${flagX - 40}L${flagX - 30} 35L${flagX - 40} 48H${flagX}Z`} fill={f.ink} /></Art>
      </Layer>
      <Layer depth={10}>
        <Floor w={w} y={base} fill={f.soft} />
        {Array.from({ length: n }, (_, col) => Array.from({ length: col + 1 }, (_, row) => (
          <Coin key={`${col}-${row}`} on={(col * (col + 1)) / 2 + row < earned} left={left + col * gap + 3} top={base - (row + 1) * high} w={gap - 6} near={step === col} row={row} thud={rig.thud} f={f} />
        )))}
        <Animated.View pointerEvents="none" style={[at(0, 0), { width: 22, height: 22, borderRadius: 11, backgroundColor: f.ink, alignItems: 'center', justifyContent: 'center' }, coin]}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: f.field }} /></Animated.View>
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={base} rise={() => { 'worklet'; return -lift.get(); }}
          onPoke={() => { 'worklet'; flip.set(0); flip.set(withDelay(90, withTiming(1, { duration: 760, easing: Easing.linear }))); }} />
      </Layer>
    </>
  );
}
function Coin({ on, left, top, w, near, row, thud, f }: { on: boolean; left: number; top: number; w: number; near: boolean; row: number; thud: SharedValue<number>; f: Field }) {
  const drop = useSharedValue(on ? 1 : 0);
  useEffect(() => { drop.set(on ? withDelay(row * 45, withSpring(1, { duration: 620, dampingRatio: 0.5 })) : withTiming(0, { duration: 160 })); }, [on, row, drop]);
  const jolt = useAnimatedStyle(() => ({ transform: [{ translateY: near ? thud.get() * 0.12 * (row + 1) : 0 }, { translateX: near ? thud.get() * 0.1 * (row % 2 ? 1 : -1) * row : 0 }] }));
  const land = useAnimatedStyle(() => ({ opacity: Math.min(1, drop.get() * 3), transform: [{ translateY: (1 - drop.get()) * -34 }, { rotate: `${(1 - drop.get()) * (row % 2 ? 16 : -16)}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[at(left, top), { width: w, height: 9 }, jolt]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 4.5, backgroundColor: f.soft }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 4.5, backgroundColor: f.ink, justifyContent: 'center', paddingLeft: 7 }, land]}><View style={{ width: '34%', height: 2.5, borderRadius: 2, backgroundColor: f.soft }} /></Animated.View>
    </Animated.View>
  );
}
