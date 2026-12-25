import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useCompetingGestures, useLongPressGesture, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing, interpolate, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue,
  withDecay, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Actor } from '../character/Actor';
import { useRig } from '../character/rig';
import type { Field } from '../core/palette';
import type { KitId } from '../core/types';
import { feel } from '../parts/feel';
import { EASE_IN_OUT, EASE_OUT, useGlide, useLoop } from '../parts/motion';
import { Layer, useStage } from '../parts/stage';
import { Event, Medicine, Savings, Transfer, Transit, Water } from './more';
import { APath, Art, at, band, BLEED, Dot, Floor, FLOOR, Ground, journey, SCENE, SIDE, UP, useDetents, type SceneProps } from './set';


/* Steps ------------------------------------------------------------------ */

/** Counter to front door. Knock, and somebody peeks out. */
function Food({ m, s, w, f }: SceneProps<'food'>) {
  const from = 54, to = w - 126, doorX = w - 82;
  const x = useGlide(from + (to - from) * journey(s, { accepted: 0, cooking: 0, on_the_way: 0.12, nearby: 0.8, delivered: 1 }), 800);
  const rig = useRig({ hop: 560 });
  const done = m.status === 'done';
  const open = useSharedValue(done ? 1 : 0), eyes = useSharedValue(0), rattle = useSharedValue(0);
  useEffect(() => { open.set(withSpring(done ? 1 : 0, { duration: 700, dampingRatio: 0.6 })); }, [done, open]);
  const { taps } = useStage();
  const knock = useTapGesture({
    enabled: taps,
    onActivate: () => {
      'worklet';
      if (done) return;
      scheduleOnRN(feel.land, false);
      rattle.set(withSequence(withTiming(1, { duration: 45 }), withTiming(-1, { duration: 60 }), withSpring(0, { duration: 260, dampingRatio: 0.4 })));
      open.set(withDelay(220, withSequence(withSpring(0.86, { duration: 420, dampingRatio: 0.7 }), withDelay(900, withTiming(0, { duration: 180, easing: EASE_OUT })))));
      eyes.set(withDelay(430, withSequence(withTiming(1, { duration: 120 }), withDelay(300, withTiming(0.1, { duration: 70 })), withTiming(1, { duration: 90 }), withDelay(260, withTiming(0, { duration: 90 })))));
    },
  });
  const door = useAnimatedStyle(() => ({ transform: [{ perspective: 260 }, { translateX: rattle.get() * 2.5 }, { rotateY: `${open.get() * 74}deg` }] }));
  const peep = useAnimatedStyle(() => ({ opacity: eyes.get() > 0.02 ? 1 : 0, transform: [{ scaleY: eyes.get() }] }));
  const flap = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + rig.thud.get() * 0.03 }] }));
  const bottom = 102, sill = FLOOR - bottom;
  return (
    <>
      <Layer depth={5}>
        <Art box={[-BLEED, FLOOR - 26, 98 + BLEED, 26]}><Path d={`M${-BLEED} ${FLOOR}H98V${FLOOR - 26}H${-BLEED}Z`} fill={f.soft} /></Art>
        <Animated.View pointerEvents="none" style={[at(-BLEED, 0), { transformOrigin: '50% 0%' }, flap]}>
          <Svg width={132} height={34}>
            {[0, 1, 2, 3, 4].map((i) => <Path key={i} d={`M${i * 26} 0h26v14a13 13 0 0 1-26 0Z`} fill={i % 2 ? f.ink : f.prop} />)}
          </Svg>
        </Animated.View>
      </Layer>
      <Layer depth={3} thud={rig.thud} kick={0.12}>
        <Art box={[doorX - 7, sill - 8, 66, bottom + 8]}>
          <Rect x={doorX - 7} y={sill - 8} width={66} height={bottom + 8} rx={9} fill={f.prop} />
          <Rect x={doorX} y={sill} width={52} height={bottom} rx={3} fill={f.ink} />
        </Art>
        <Animated.View pointerEvents="none" style={[at(doorX + 5, sill + 30), { flexDirection: 'row', gap: 6 }, peep]}>
          {[0, 1].map((i) => <View key={i} style={{ width: 9, height: 11, borderRadius: 6, backgroundColor: f.prop }} />)}
        </Animated.View>
        <GestureDetector gesture={knock} touchAction="pan-y">
          <Animated.View style={[at(doorX, sill), { width: 52, height: bottom, borderRadius: 3, backgroundColor: f.soft, transformOrigin: '100% 50%' }, door]}>
            <View style={[at(8, 48), { width: 8, height: 8, borderRadius: 4, backgroundColor: f.prop }]} />
            <View style={[at(12, 12), { width: 28, height: 24, borderRadius: 3, backgroundColor: f.field, opacity: 0.55 }]} />
          </Animated.View>
        </GestureDetector>
      </Layer>
      <Layer depth={10}>
        <Art box={band(w, FLOOR)}>
          <Ground w={w} fill={f.ink} />
          {[0.2, 0.45, 0.7].map((p) => <Rect key={p} x={w * p} y={FLOOR + 11} width={28} height={4} rx={2} fill={f.field} />)}
        </Art>
        <Actor m={m} f={f} rig={rig} size={88} w={w} x={x} floor={FLOOR} rise={(v) => { 'worklet'; return interpolate(v, [from, from + (to - from) * 0.12, from + (to - from) * 0.22], [-26, -26, 0], 'clamp'); }} />
      </Layer>
    </>
  );
}

/** A sorting belt with a scanner. Under the light you can see what's inside. */
function Parcel({ m, w, f }: SceneProps) {
  const x = useGlide(56 + (w - 112) * m.progress, 900);
  const rig = useRig({ bounce: 0.3, hop: 460 });
  const belt = FLOOR - 14, size = 90;
  const n = Math.max(5, Math.floor(w / 38)), gap = w / n;
  const beamL = w / 2 - 44, beamW = 88;
  const ghost = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() + rig.x.get() - size / 2 - beamL }, { translateY: rig.y.get() }, { rotate: `${rig.angle.get()}deg` }, { scaleY: 1 + rig.squash.get() }],
  }));
  return (
    <>
      <Layer depth={4}>
        <Art box={[w / 2 - 54, -BLEED, 108, belt + BLEED]}>
          <Path d={`M${beamL} 44H${beamL + beamW}V${belt}H${beamL}Z`} fill={f.prop} opacity={0.5} />
          <Rect x={w / 2 - 54} y={-BLEED} width={108} height={64 + 8} rx={10} fill={f.ink} />
          <Rect x={beamL} y={42} width={beamW} height={6} rx={3} fill={f.prop} />
        </Art>
      </Layer>
      <Layer depth={9}>
        <Art box={band(w, belt)}>
          <Rect x={-BLEED} y={belt} width={w + BLEED * 2} height={8} fill={f.ink} />
          <Ground w={w} y={belt + 8} fill={f.soft} />
        </Art>
        {Array.from({ length: n }, (_, i) => <Roller key={i} x={x} thud={rig.thud} order={i} left={gap * (i + 0.5) - 10} top={belt + 14} f={f} />)}
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={belt} />
        <View pointerEvents="none" style={[at(beamL, 48), { width: beamW, height: belt - 48, overflow: 'hidden' }]}>
          <Animated.View style={[at(0, belt - size * 0.92 - 48), { width: size, height: size, transformOrigin: '50% 92%' }, ghost]}>
            <Svg width={size} height={size} viewBox="0 0 100 100">
              <Path d="M11 40L21 22Q22 20 25 20H75Q78 20 79 22L89 40V85a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7Z" fill={f.ink} />
              <Path d="M18 43H82V83a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3Z" fill="none" stroke={f.soft} strokeWidth={2.5} strokeDasharray="5 5" />
              <Path d="M29 68V58a21 21 0 0 1 42 0V68" fill="none" stroke={f.prop} strokeWidth={6} />
              <Rect x={23} y={62} width={13} height={20} rx={6} fill={f.prop} /><Rect x={64} y={62} width={13} height={20} rx={6} fill={f.prop} />
            </Svg>
          </Animated.View>
        </View>
      </Layer>
    </>
  );
}
function Roller({ x, thud, order, left, top, f }: { x: SharedValue<number>; thud: SharedValue<number>; order: number; left: number; top: number; f: Field }) {
  const turn = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(x.get() - left - 10) / 90);
    return { transform: [{ translateY: thud.get() * near * 0.5 }, { rotate: `${(x.get() / 10) * 57.3}deg` }] };
  });
  return (
    <Animated.View pointerEvents="none" key={order} style={[at(left, top), { width: 20, height: 20, borderRadius: 10, backgroundColor: f.ink }, turn]}>
      <View style={[at(8, 2), { width: 4, height: 7, borderRadius: 2, backgroundColor: f.prop }]} />
    </Animated.View>
  );
}

/** One hill to your pickup stop, one to where you're going. Tap to flash the lights. */
function Ride({ m, s, w, f }: SceneProps<'ride'>) {
  const from = 54, to = w - 84, run = to - from;
  const x = useGlide(from + run * journey(s, { matched: 0, arriving: 0, waiting: 0.5, riding: 0.5, arrived: 1 }), 900);
  const rig = useRig({ bounce: 0.36, hop: 420 });
  const lights = useSharedValue(0), pop = useSharedValue(1);
  const hill = (px: number) => { 'worklet'; const v = Math.min(1, Math.max(0, (px - from) / run)); return (Math.cos(v * Math.PI * 4) - 1) * 11; };
  const road = useMemo(() => {
    let d = `M${-BLEED} ${FLOOR}`;
    for (let i = 0; i <= 48; i++) { const px = from + (run * i) / 48; d += `L${px} ${FLOOR + (Math.cos((i / 48) * Math.PI * 4) - 1) * 11}`; }
    return `${d}L${w + BLEED} ${FLOOR}`;
  }, [run, w]);
  const pin = w - 32, stop = from + run / 2 + 48, stopY = FLOOR + hill(stop);
  const done = m.status === 'done';
  useEffect(() => { if (done) pop.set(withSequence(withTiming(0.7, { duration: 90 }), withSpring(1, { duration: 600, dampingRatio: 0.35 }))); }, [done, pop]);
  const beam = useAnimatedStyle(() => ({ opacity: lights.get(), transform: [{ translateX: x.get() + rig.x.get() }, { translateY: hill(x.get()) + rig.y.get() }, { scale: 0.7 + lights.get() * 0.3 }] }));
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }, { rotate: `${rig.thud.get() * 1.2}deg` }] }));
  return (
    <>
      <Layer depth={2}><Art box={band(w, 80, SCENE)}><Path d={`M${-BLEED} ${FLOOR}Q${w * 0.2} 62 ${w * 0.46} ${FLOOR}Q${w * 0.72} 44 ${w + BLEED} 116V${SCENE}H${-BLEED}Z`} fill={f.soft} opacity={0.42} /></Art></Layer>
      <Layer depth={6}>
        <Art box={[stop - 14, stopY - 86, 28, 90]}>
          <Rect x={stop - 2} y={stopY - 66} width={4} height={70} fill={f.ink} />
          <Rect x={stop - 14} y={stopY - 86} width={28} height={26} rx={7} fill={f.ink} />
          <Circle cx={stop} cy={stopY - 73} r={5} fill={f.prop} />
        </Art>
        <Animated.View pointerEvents="none" style={[at(pin - 22, FLOOR - 74), { transformOrigin: '50% 100%' }, mark]}>
          <Svg width={44} height={72}><Path d="M22 70L7 40A21 21 0 1 1 37 40Z" fill={f.ink} /><Circle cx={22} cy={25} r={8} fill={f.prop} /></Svg>
        </Animated.View>
      </Layer>
      <Layer depth={10}>
        <Art box={band(w, FLOOR - 30)}>
          <Path d={`${road}V${SCENE + BLEED}H${-BLEED}Z`} fill={f.soft} />
          <Path d={road} stroke={f.ink} strokeWidth={10} fill="none" />
          <Path d={road} stroke={f.field} strokeWidth={2} strokeDasharray="12 12" fill="none" />
        </Art>
        <Animated.View pointerEvents="none" style={[at(-75, FLOOR - 58), { transformOrigin: '50% 50%' }, beam]}>
          <Svg width={150} height={60}><Path d="M48 30L0 6V60Z" fill={f.prop} opacity={0.75} /><Path d="M102 30L150 6V60Z" fill={f.prop} opacity={0.75} /></Svg>
        </Animated.View>
        <Actor m={m} f={f} rig={rig} size={82} w={w} x={x} floor={FLOOR - 4} rise={hill}
          tilt={(px) => { 'worklet'; const v = Math.min(1, Math.max(0, (px - from) / run)); return -Math.sin(v * Math.PI * 4) * 16; }}
          onPoke={() => { 'worklet'; lights.set(withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 90 }), withTiming(1, { duration: 60 }), withDelay(260, withTiming(0, { duration: 260 })))); }} />
      </Layer>
    </>
  );
}

/** Airport to airport. Tap the plane and it loops the loop. */
function Flight({ m, s, w, f, font }: SceneProps<'flight'>) {
  const from = 54, to = w - 54, run = to - from, top = 60, base = 92;
  const x = useGlide(from + run * journey(s, { check_in: 0, boarding: 0, in_air: 0, landed: 1 }), 1100);
  const rig = useRig({ float: true, hop: 60 });
  const loop = useSharedValue(0);
  const air = (px: number) => { 'worklet'; const v = Math.min(1, Math.max(0, (px - from) / run)); return -4 * top * v * (1 - v); };
  const turn = useDerivedValue(() => -360 * loop.get());
  const swing = useDerivedValue(() => (Math.cos(loop.get() * Math.PI * 2) - 1) * 20);
  const flown = useAnimatedStyle(() => ({ width: Math.max(0, x.get() - from) }));
  const arc = `M${from} ${base}Q${w / 2} ${base - top * 2} ${to} ${base}`;
  const code = { fontSize: 28, lineHeight: 32, color: f.text ?? f.ink, fontFamily: font, ...(font ? null : { fontWeight: '700' as const }) };
  return (
    <>
      <Layer depth={3}><Art box={[10, 14, 64, 30]}><Path d="M14 40q2-11 14-10q6-11 17-5q10-3 12 7q10 0 10 9Z" fill={f.prop} opacity={0.75} /></Art></Layer>
      <Layer depth={-5}><Dot x={w * 0.68} y={34} r={15} fill={f.prop} /></Layer>
      <Layer depth={8}>
        <Art box={[from - 4, base - top - 4, run + 8, top + 8]}>
          <Path d={arc} stroke={f.ink} strokeWidth={3} strokeDasharray="0.1 9" strokeLinecap="round" fill="none" />
        </Art>
        <Art box={band(w, 118)}>
          <Path d={`M${-BLEED} ${SCENE + BLEED}V140Q${w / 2} 100 ${w + BLEED} 140V${SCENE + BLEED}Z`} fill={f.soft} />
        </Art>
        <Animated.View pointerEvents="none" style={[at(from, 0), { height: SCENE, overflow: 'hidden' }, flown]}>
          <View style={at(-from, 0)}><Svg width={w} height={base + 4}><Path d={arc} stroke={f.prop} strokeWidth={5} strokeLinecap="round" fill="none" /></Svg></View>
        </Animated.View>
        <Text maxFontSizeMultiplier={1.2} style={[at(20, 124), code]}>{s.from}</Text>
        <Text maxFontSizeMultiplier={1.2} style={[code, { position: 'absolute', right: 20, top: 124 }]}>{s.to}</Text>
      </Layer>
      <Layer depth={16}>
        <Actor m={m} f={f} rig={rig} size={80} w={w} x={x} floor={base + 28} rise={air} turn={turn} shiftY={swing} shadow={false} pivot="middle"
          tilt={(px) => { 'worklet'; return interpolate((px - from) / run, [0, 0.06, 0.5, 0.94, 1], [0, -20, 0, 20, 0], 'clamp'); }}
          onPoke={() => { 'worklet'; if (loop.get() === 0) loop.set(withSequence(withTiming(1, { duration: 760, easing: EASE_IN_OUT }), withTiming(0, { duration: 0 }))); }} />
      </Layer>
    </>
  );
}

/** Up the stairs to your flat. Tap the toolbox and the tools jump out. */
function Service({ m, s, w, f }: SceneProps<'service'>) {
  const n = 3, rise = 17, from = 58, to = w - 60, run = (to - from) / n, size = 76;
  const x = useGlide(from + (to - from) * journey(s, { booked: 0, on_the_way: 0, working: 1, finished: 1 }), 900);
  const rig = useRig({ bounce: 0.3, hop: 480 });
  const tools = useSharedValue(0);
  const base = FLOOR + 10;
  const climb = (px: number) => {
    'worklet';
    const k = Math.min(n, Math.max(0, (px - from) / run)), whole = Math.floor(k);
    // Climb in the middle of each tread, so the feet clear the edge.
    const c = Math.min(1, Math.max(0, (k - whole - 0.2) / 0.3));
    return -rise * (whole + c) - Math.sin(c * Math.PI) * 13;
  };
  const d = useMemo(() => {
    let p = `M${-BLEED} ${SCENE + BLEED}V${base}H${from + run * 0.5}`;
    for (let i = 1; i <= n; i++) p += `V${base - rise * i}H${i === n ? w + BLEED : from + run * (i + 0.5)}`;
    return `${p}V${SCENE + BLEED}Z`;
  }, [base, run, w]);
  return (
    <>
      <Layer depth={3} thud={rig.thud} kick={0.15}>
        <Art box={[14, 22, 66, 56]}>
          <Rect x={22} y={24} width={50} height={44} rx={6} fill={f.prop} />
          <Path d="M47 24V68M22 46H72" stroke={f.soft} strokeWidth={5} />
          <Rect x={16} y={68} width={62} height={7} rx={3.5} fill={f.ink} />
        </Art>
      </Layer>
      <Layer depth={10}>
        <Art box={band(w, base - rise * n)}><Path d={d} fill={f.ink} /></Art>
        {[-1, 0, 1].map((i) => <Tool key={i} i={i} t={tools} x={x} ox={rig.x} oy={rig.y} climb={climb} top={base - size * 0.72} f={f} />)}
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={base} rise={climb}
          onPoke={() => { 'worklet'; tools.set(withSequence(withSpring(1, { duration: 480, dampingRatio: 0.45 }), withDelay(420, withTiming(0, { duration: 200, easing: EASE_IN_OUT })))); }} />
      </Layer>
    </>
  );
}
const TOOL = [
  'M9 0Q2 2 3 9Q4 14 8 15V38Q8 42 11 42T14 38V15Q18 14 19 9Q20 2 13 0V8H9Z',
  'M3 2H19V12H14V40Q14 43 11 43T8 40V12H3Z',
  'M8 0H14V20H17V38Q17 43 11 43T5 38V20H8Z',
];
function Tool({ i, t, x, ox, oy, climb, top, f }: { i: number; t: SharedValue<number>; x: SharedValue<number>; ox: SharedValue<number>; oy: SharedValue<number>; climb: (x: number) => number; top: number; f: Field }) {
  const up = useAnimatedStyle(() => ({
    opacity: t.get() > 0.03 ? 1 : 0,
    transform: [{ translateX: x.get() + ox.get() - 11 + i * 17 }, { translateY: climb(x.get()) + oy.get() - t.get() * (38 - Math.abs(i) * 7) }, { rotate: `${i * 24 * t.get()}deg` }],
  }));
  return <Animated.View pointerEvents="none" style={[at(0, top), { transformOrigin: '50% 100%' }, up]}><Svg width={22} height={44}><Path d={TOOL[i + 1]} fill={i ? f.prop : f.ink} /></Svg></Animated.View>;
}

/* Time ------------------------------------------------------------------- */

/** Drop the kettlebell and the plates jump. */
function Workout({ m, s, w, f }: SceneProps<'workout'>) {
  const done = m.status === 'done';
  const p = useGlide(done ? 1 : m.progress, 1000, true);
  const rig = useRig({ gravity: 4200, bounce: 0.22, hop: 620 });
  const x = useSharedValue(66);
  const shown = Math.min(8, Math.max(1, s.sets)), left = 134, gap = 7;
  const pw = Math.min(30, (w - left - 24 - gap * (shown - 1)) / shown);
  return (
    <>
      <Layer depth={4} thud={rig.thud} kick={0.5}><Art box={[left - 14, 76, w, 11]}><Rect x={left - 14} y={76} width={w} height={11} fill={f.ink} /></Art></Layer>
      <Layer depth={7}>
        {Array.from({ length: shown }, (_, i) => (
          <Plate key={i} i={i} rig={rig.thud} p={p} current={!done && i === s.set - 1} full={done || i < s.set - 1} left={left + i * (pw + gap)} w={pw} h={98 - Math.abs(i - (shown - 1) / 2) * 7} f={f} />
        ))}
      </Layer>
      <Layer depth={11}>
        <Floor w={w} fill={f.soft} />
        <Actor m={m} f={f} rig={rig} size={104} w={w} x={x} floor={FLOOR + 4} />
      </Layer>
    </>
  );
}
function Plate({ i, rig, p, current, full, left, w, h, f }: { i: number; rig: SharedValue<number>; p: SharedValue<number>; current: boolean; full: boolean; left: number; w: number; h: number; f: Field }) {
  const slam = useSharedValue(0), was = useRef(full);
  useEffect(() => {
    if (full && !was.current) { slam.set(withSequence(withTiming(1, { duration: 70 }), withSpring(0, { duration: 620, dampingRatio: 0.3 }))); feel.land(true); }
    was.current = full;
  }, [full, slam]);
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: -rig.get() * (0.7 + (i % 2) * 0.5) }, { rotate: `${rig.get() * (i % 2 ? 0.5 : -0.5) + slam.get() * 7}deg` }, { scale: 1 + slam.get() * 0.14 }] }));
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: h * (1 - p.get()) }] }));
  return (
    <Animated.View pointerEvents="none" style={[at(left, 81.500 - h / 2), { width: w, height: h, borderRadius: 8, overflow: 'hidden', backgroundColor: full ? f.ink : f.prop }, jump]}>
      {current && <Animated.View style={[{ width: w, height: h + 2, backgroundColor: f.ink }, rise]} />}
    </Animated.View>
  );
}

/** Turn the dial to add time. It clicks every five minutes. */
function Parking({ m, s, w, f }: SceneProps<'parking'>) {
  const stage = useStage();
  const n = 31, cx = w / 2, outer = Math.min(w / 2 - 14, 126);
  const [extra, setExtra] = useState(0);
  const perTick = Math.max(1, (s.endsAt - s.startedAt) / 60000 / (n - 1));
  const lit = Math.ceil((1 - m.progress) * (n - 1));
  const added = Math.round((extra * 5) / perTick);
  const x = useSharedValue(cx);
  const rig = useRig({ bounce: 0.25, hop: 340 });
  const { drag, gesture } = useDetents({
    size: 15, min: 0, max: 24,
    onStep: useCallback((k: number) => { setExtra(k); stage.peek(k ? { headline: 'Add time', detail: 'Let go to confirm', value: String(k * 5), unit: 'min' } : null); }, [stage]),
    onEnd: useCallback((k: number) => { if (k) stage.handlers.onAddTime?.(k * 5); setExtra(0); stage.peek(null); }, [stage]),
  });
  const ratchet = useAnimatedStyle(() => ({ transform: [{ rotate: `${((drag.get() % 15) / 15) * 3 + rig.thud.get() * 0.25}deg` }] }));
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <Animated.View style={{ width: w, height: SCENE }}>
        <Layer depth={3}>
          <Animated.View pointerEvents="none" style={[at(0, FLOOR - outer - 10), { width: w, height: (outer + 10) * 2, transformOrigin: '50% 50%' }, ratchet]}>
            <Svg width={w} height={outer + 14}>
              {Array.from({ length: n }, (_, i) => {
                const a = Math.PI * (1 - i / (n - 1)), big = i % 5 === 0, on = i <= lit, plus = !on && i <= lit + added;
                const r2 = plus ? outer + 6 : outer, r1 = r2 - (big ? 26 : 16);
                return <Line key={i} x1={cx + Math.cos(a) * r1} y1={outer + 10 - Math.sin(a) * r1} x2={cx + Math.cos(a) * r2} y2={outer + 10 - Math.sin(a) * r2} stroke={plus ? f.prop : on ? f.ink : f.soft} strokeWidth={big ? 7.500 : 5} strokeLinecap="round" />;
              })}
            </Svg>
          </Animated.View>
        </Layer>
        <Layer depth={10}>
          <Art box={band(w, FLOOR)}><Ground w={w} fill={f.soft} /><Rect x={-BLEED} y={FLOOR} width={w + BLEED * 2} height={6} fill={f.prop} /></Art>
          <Actor m={m} f={f} rig={rig} size={100} w={w} x={x} floor={FLOOR} />
        </Layer>
      </Animated.View>
    </GestureDetector>
  );
}

/** Slide the ruler to change the time. Tap the pot to peek under the lid. */
function Cooking({ m, s, w, f }: SceneProps<'cooking'>) {
  const stage = useStage();
  const total = Math.max(1, (s.endsAt - s.startedAt) / 60000);
  const gap = 26, hob = FLOOR - 16, left = Math.max(0, total * (1 - m.progress));
  const marks = Math.min(90, Math.ceil(left) + 26);
  const rig = useRig({ bounce: 0.28, hop: 380 });
  const x = useSharedValue(w / 2), steam = useSharedValue(0);
  // The pointer reads minutes left, so zero slides toward it.
  const slide = useGlide(left * gap, 1000, true);
  const done = m.status === 'done', off = done || m.mood === 'out' || m.status === 'paused';
  const { drag, gesture } = useDetents({
    size: gap, min: -Math.max(0, Math.floor(left) - 1), max: 20,
    onStep: useCallback((k: number) => stage.peek(k ? { headline: k > 0 ? 'Cook longer' : 'Stop sooner', detail: 'Let go to confirm', value: String(Math.abs(k)), unit: 'min' } : null), [stage]),
    onEnd: useCallback((k: number) => { if (k) stage.handlers.onAddTime?.(k); stage.peek(null); }, [stage]),
  });
  const tape = useAnimatedStyle(() => ({ transform: [{ translateX: w / 2 - slide.get() - drag.get() }] }));
  // Nearly done: the lid can't sit still.
  const boiling = m.mood === 'alert' && !off && !stage.reduced;
  const simmer = useLoop(boiling, stage.awake, () => {
    'worklet';
    return withRepeat(withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 90 }), withDelay(140, withTiming(0.6, { duration: 60 })), withTiming(0, { duration: 80 }), withDelay(420, withTiming(0, { duration: 1 }))), -1);
  });
  const loose = useDerivedValue(() => rig.loose.get() - simmer.get() * 5);
  const pot = useMemo(() => ({ ...rig, loose }), [rig, loose]);
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <Animated.View style={{ width: w, height: SCENE }}>
        <Layer depth={4}>{[-1, 0, 1].map((i) => <Puff key={i} i={i} t={steam} x={w / 2} top={30} color={f.prop} />)}</Layer>
        <Layer depth={10}>
          <Floor w={w} y={hob} fill={f.ink} />
          {!off && [-27, -9, 9, 27].map((dx, i) => <Flame key={dx} i={i} left={w / 2 + dx - 8} top={hob - 17} thud={rig.thud} color={i % 3 ? f.prop : f.soft} />)}
          <Animated.View pointerEvents="none" style={[at(0, hob + 11), tape]}>
            <Svg width={marks * gap + 6} height={30}>
              {Array.from({ length: marks }, (_, i) => <Rect key={i} x={i * gap} y={0} width={3.500} height={i % 5 === 0 ? 24 : 13} rx={1.750} fill={i === 0 ? f.field : f.prop} />)}
            </Svg>
          </Animated.View>
          <Art box={[w / 2 - 10, hob, 24, 15]}><Path d={`M${w / 2 - 8} ${hob}h19l-9.500 13Z`} fill={f.field} /></Art>
          <Actor m={m} f={f} rig={pot} size={102} w={w} x={x} floor={hob - (off ? 0 : 8)} shadow={off}
            onPoke={() => { 'worklet'; steam.set(0); steam.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) })); }} />
        </Layer>
      </Animated.View>
    </GestureDetector>
  );
}
function Puff({ i, t, x, top, color }: { i: number; t: SharedValue<number>; x: number; top: number; color: string }) {
  const rise = useAnimatedStyle(() => {
    const v = Math.max(0, Math.min(1, t.get() * 1.3 - Math.abs(i) * 0.15));
    return { opacity: v > 0 && v < 1 ? (1 - v) * 0.9 : 0, transform: [{ translateX: i * (18 + v * 26) }, { translateY: -v * 46 }, { scale: 0.5 + v * 1.3 }] };
  });
  return <Animated.View pointerEvents="none" style={[at(x - 13, top), { width: 26, height: 26, borderRadius: 13, backgroundColor: color }, rise]} />;
}
function Flame({ i, left, top, thud, color }: { i: number; left: number; top: number; thud: SharedValue<number>; color: string }) {
  const duck = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.4, 1 - Math.abs(thud.get()) * 0.04) }] }));
  return <Animated.View pointerEvents="none" key={i} style={[at(left, top), { transformOrigin: '50% 100%' }, duck]}><Svg width={16} height={18}><Path d="M1 18Q1 9 8 2Q15 9 15 18Z" fill={color} /></Svg></Animated.View>;
}

/** The candle is the clock. Hold the flame to pinch it out, tap the wick to light it again. */
function Focus({ m, w, f }: SceneProps) {
  const stage = useStage();
  const p = useGlide(m.progress, 1000, true);
  const cx = w / 2, burnt = 36, plate = 134, size = 120;
  const x = useSharedValue(cx);
  const rig = useRig({ bounce: 0.2, hop: 260 });
  const lit = m.mood !== 'out' && m.status !== 'done' && m.status !== 'paused';
  const flame = useSharedValue(lit ? 1 : 0), smoke = useSharedValue(0);
  useEffect(() => { flame.set(lit ? withSpring(1, { duration: 700, dampingRatio: 0.35 }) : withTiming(0, { duration: 120 })); }, [lit, flame]);
  // A real flame is never still. This is the only constant motion on the card.
  const sway = useLoop(lit && !stage.reduced, stage.awake, () => {
    'worklet';
    return withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(-0.6, { duration: 1300, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 700, easing: Easing.inOut(Easing.sin) })), -1);
  });
  const snuffed = useCallback(() => { feel.land(false); stage.handlers.onPause?.(true); }, [stage]);
  const relit = useCallback(() => { feel.pickUp(); stage.handlers.onPause?.(false); }, [stage]);
  const canPause = !!stage.handlers.onPause;
  const out = useSharedValue(0);
  const pinch = useLongPressGesture({
    minDuration: 600, enabled: lit,
    onBegin: () => { 'worklet'; out.set(0); flame.set(withTiming(0.25, { duration: 600, easing: Easing.linear })); },
    onActivate: () => {
      'worklet';
      out.set(1);
      flame.set(withTiming(0, { duration: 80 }));
      smoke.set(0); smoke.set(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }));
      scheduleOnRN(snuffed);
      if (!canPause) flame.set(withDelay(900, withSpring(1, { duration: 700, dampingRatio: 0.35 })));
    },
    onFinalize: (e) => { 'worklet'; if (e.canceled && out.get() === 0) flame.set(withSpring(1, { duration: 500, dampingRatio: 0.35 })); },
  });
  const strike = useTapGesture({ enabled: m.status === 'paused' && canPause, onActivate: () => { 'worklet'; scheduleOnRN(relit); } });
  const wick = useCompetingGestures(pinch, strike);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: p.get() * burnt }] }));
  const fire = useAnimatedStyle(() => {
    const push = -rig.x.get() * 0.3 - Math.max(-30, Math.min(30, rig.vx.get() * 0.03));
    return { opacity: flame.get() > 0.02 ? 1 : 0, transform: [{ translateX: rig.x.get() }, { translateY: rig.y.get() }, { rotate: `${stage.leanX.get() * -16 + push + sway.get() * 3}deg` }, { scaleX: 0.55 + flame.get() * 0.45 - sway.get() * 0.03 }, { scaleY: flame.get() * (1 + sway.get() * 0.05) + rig.squash.get() }] };
  });
  const glow = useAnimatedStyle(() => ({ transform: [{ translateX: rig.x.get() * 0.8 }, { translateY: rig.y.get() * 0.8 }, { scale: Math.max(0.001, flame.get()) * (1 + sway.get() * 0.025) }] }));
  return (
    <View style={{ width: w, height: SCENE, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, sink]} pointerEvents="box-none">
        <Layer depth={4}>
          {([[112, 0.32], [78, 0.55], [46, 1]] as const).map(([r, o]) => <Animated.View key={r} pointerEvents="none" style={[at(cx - r, 32 - r), { width: r * 2, height: r * 2, borderRadius: r, backgroundColor: f.soft, opacity: o }, glow]} />)}
        </Layer>
        <Layer depth={9}>
          <Art box={[cx - 29, 118, 58, 70]}><Rect x={cx - 29} y={118} width={58} height={70} fill={f.prop} /></Art>
          <Smoke t={smoke} x={cx} top={34} color={f.ink} />
          <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={16 + size * 0.92} still shadow={false} />
          <GestureDetector gesture={wick} touchAction="pan-y">
            <View style={[at(cx - 34, 0), { width: 68, height: 56 }]}>
              <Animated.View pointerEvents="none" style={[at(18, 4), { width: 32, height: 44, transformOrigin: '50% 96%' }, fire]}>
                <Svg width={32} height={44}><Path d="M16 0Q32 17 27 31Q23 43 16 43T5 31Q1 20 16 0Z" fill="#FF9A3D" /><Path d="M16 18Q24 28 21 35Q19 42 16 42T11 35Q8 28 16 18Z" fill={f.prop} /></Svg>
              </Animated.View>
            </View>
          </GestureDetector>
        </Layer>
      </Animated.View>
      <Layer depth={13}>
        <Art box={[cx - 80, plate - 4, 190, SCENE + 10 - plate]}>
          <Path d={`M${cx - 78} ${plate}H${cx + 78}Q${cx + 72} ${SCENE + 4} ${cx + 44} ${SCENE + 4}H${cx - 44}Q${cx - 72} ${SCENE + 4} ${cx - 78} ${plate}Z`} fill={f.ink} />
          <Path d={`M${cx + 76} ${plate + 4}q25-6 25 9t-34 8`} stroke={f.ink} strokeWidth={7} fill="none" />
        </Art>
      </Layer>
    </View>
  );
}
function Smoke({ t, x, top, color }: { t: SharedValue<number>; x: number; top: number; color: string }) {
  const drift = useAnimatedStyle(() => ({ opacity: t.get() > 0 && t.get() < 1 ? (1 - t.get()) * 0.8 : 0, transform: [{ translateY: -t.get() * 30 }, { scaleX: 1 + t.get() }, { scaleY: 0.5 + t.get() * 0.6 }] }));
  return <Animated.View pointerEvents="none" style={[at(x - 12, top - 30), { transformOrigin: '50% 100%' }, drift]}><Svg width={24} height={44}><Path d="M12 43C2 34 22 28 12 19S16 6 12 1" stroke={color} strokeWidth={3.500} strokeLinecap="round" fill="none" /></Svg></Animated.View>;
}

/** Flick the wheel and it keeps spinning. */
function Rental({ m, w, f }: SceneProps) {
  const size = 104, from = 62, to = w - 98;
  const x = useGlide(from + (to - from) * m.progress, 1000, true);
  const radius = size * 0.42;
  const rig = useRig({ bounce: 0.5, rollRadius: radius, hop: 480 });
  const free = useSharedValue(0), notch = useSharedValue(0);
  const flick = usePanGesture({
    activeOffsetX: SIDE, failOffsetY: UP,
    onUpdate: (e) => { 'worklet'; free.set(free.get() + (e.changeX / radius) * 57.3); },
    onDeactivate: (e) => { 'worklet'; free.set(withDecay({ velocity: (Math.max(-2600, Math.min(2600, e.velocityX)) / radius) * 57.3, deceleration: 0.9975 })); },
  });
  // The hub clicks as it freewheels, once every quarter turn.
  useDerivedValue(() => {
    const q = Math.floor(free.get() / 90);
    if (q !== notch.get()) { notch.set(q); scheduleOnRN(feel.tick); }
  });
  const spin = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() + rig.x.get() - size / 2 }, { translateY: rig.y.get() }, { rotate: `${((x.get() - from + rig.x.get()) / radius) * 57.3 + free.get()}deg` }],
  }));
  const level = useDerivedValue(() => -rig.angle.get());
  return (
    <GestureDetector gesture={flick} touchAction="pan-y">
      <Animated.View style={{ width: w, height: SCENE }}>
        <Layer depth={3}><Art box={band(w, 74, FLOOR)}><Path d={`M${-BLEED} ${FLOOR}V96q22-22 44 0q20-34 52-4q26-26 48 6q30-20 52 8V${FLOOR}Z`} fill={f.soft} opacity={0.6} /></Art></Layer>
        <Layer depth={7} thud={rig.thud} kick={0.3}>
          <Art box={[w - 58, 42, 56, FLOOR - 42]}>
            <Path d={`M${w - 44} ${FLOOR}V66Q${w - 44} 44 ${w - 24} 44T${w - 4} 66V${FLOOR}Z`} fill={f.prop} />
            <Rect x={w - 35} y={60} width={22} height={20} rx={5} fill={f.ink} />
            <Rect x={w - 56} y={100} width={22} height={10} rx={5} fill={f.ink} />
          </Art>
        </Layer>
        <Layer depth={11}>
          <Art box={band(w, FLOOR)}>
            <Ground w={w} fill={f.ink} />
            {[0.1, 0.38, 0.66].map((v) => <Rect key={v} x={w * v} y={FLOOR + 11} width={36} height={4} rx={2} fill={f.soft} />)}
          </Art>
          <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={FLOOR} still turn={level} pivot="middle" />
          <Animated.View pointerEvents="none" style={[at(0, FLOOR - size * 0.92), { width: size, height: size }, spin]}>
            <Svg width={size} height={size} viewBox="0 0 100 100">
              {Array.from({ length: 12 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2;
                return <Line key={i} x1={50 + Math.cos(a) * 24} y1={50 + Math.sin(a) * 24} x2={50 + Math.cos(a) * 35} y2={50 + Math.sin(a) * 35} stroke={f.prop} strokeWidth={2.4} />;
              })}
              <Rect x={45} y={9} width={10} height={6} rx={3} fill={f.prop} />
            </Svg>
          </Animated.View>
        </Layer>
      </Animated.View>
    </GestureDetector>
  );
}

/* Live numbers ----------------------------------------------------------- */

/** A tank of charge. It sloshes when you tilt or bump it. Drag the line to set where to stop. */
function Charging({ m, s, w, f }: SceneProps<'charging'>) {
  const stage = useStage();
  const left = 18, bw = w - 52, iw = bw - 16, h = 104, top = 28;
  const goal = s.target ?? 100;
  const level = useGlide(iw * m.progress, 900);
  const rig = useRig({ bounce: 0.3, hop: 260 });
  const x = useDerivedValue(() => left + 8 + Math.max(34, Math.min(iw - 34, level.get() - 2)));
  const surge = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    surge.set(withSequence(withTiming(1, { duration: 260 }), withSpring(0, { duration: 1300, dampingRatio: 0.22 })));
  }, [m.progress, surge]);
  const line = useSharedValue((iw * goal) / 100), grip = useSharedValue(0), start = useSharedValue(0), notch = useSharedValue(goal);
  useEffect(() => { line.set(withSpring((iw * goal) / 100, { duration: 420, dampingRatio: 0.7 })); notch.set(goal); }, [goal, iw, line, notch]);
  const show = useCallback((v: number) => stage.peek({ headline: 'Stop charging at', detail: 'Let go to set the limit', value: String(v), unit: '%' }), [stage]);
  const drop = useCallback((v: number) => { stage.peek(null); if (v !== goal) stage.handlers.onSetTarget?.(v); }, [stage, goal]);
  const canSet = !!stage.handlers.onSetTarget;
  const low = Math.min(95, Math.max(20, Math.ceil(s.percent / 5) * 5));
  const pull = usePanGesture({
    activeOffsetX: SIDE, failOffsetY: UP,
    onActivate: () => { 'worklet'; start.set(line.get()); grip.set(withSpring(1, { duration: 250, dampingRatio: 0.6 })); },
    onUpdate: (e) => {
      'worklet';
      const lo = (iw * low) / 100, to = start.get() + e.translationX;
      line.set(to < lo ? lo + (to - lo) * 0.2 : to > iw ? iw + (to - iw) * 0.2 : to);
      const v = Math.max(low, Math.min(100, Math.round((to / iw) * 20) * 5));
      if (v !== notch.get()) { notch.set(v); scheduleOnRN(feel.tick); }
      scheduleOnRN(show, notch.get());
    },
    onDeactivate: () => {
      'worklet';
      grip.set(withSpring(0, { duration: 300 }));
      line.set(withSpring((iw * (canSet ? notch.get() : goal)) / 100, { duration: 420, dampingRatio: 0.6 }));
      scheduleOnRN(drop, notch.get());
    },
  });
  const liquid = (shift: number, sway: number) => {
    'worklet';
    const e = level.get() + shift;
    const a = (stage.leanX.get() * 13 + rig.thud.get() * 0.9 + surge.get() * 12) * sway;
    const b = (rig.thud.get() * -1.2 + surge.get() * 9) * sway;
    return `M-4 -4H${e + a}C${e + a + b} ${h * 0.3} ${e - a - b} ${h * 0.62} ${e - a} ${h + 4}H-4Z`;
  };
  const front = useAnimatedProps(() => ({ d: liquid(0, 1) }));
  const back = useAnimatedProps(() => ({ d: liquid(9, -0.8) }));
  const tab = useAnimatedStyle(() => ({ transform: [{ translateX: left + 8 + line.get() }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ scale: 1 + grip.get() * 0.35 }, { translateY: -grip.get() * 3 }] }));
  const full = m.status === 'done', live = m.status === 'live' && !stage.reduced;
  return (
    <GestureDetector gesture={pull} touchAction="pan-y">
      <Animated.View style={{ width: w, height: SCENE }}>
        <Layer depth={6}>
          <Art box={[left - 1, top - 9, bw + 20, h + 18]}>
            <Rect x={left + bw - 6} y={top + 30} width={24} height={h - 44} rx={9} fill={f.ink} />
            <Rect x={left} y={top - 8} width={bw} height={h + 16} rx={28} fill={f.ink} />
          </Art>
          <View pointerEvents="none" style={[at(left + 8, top), { width: iw, height: h, borderRadius: 20, overflow: 'hidden', backgroundColor: f.prop }]}>
            <Svg width={iw} height={h}><APath animatedProps={back} fill={f.field} /><APath animatedProps={front} fill={f.soft} /></Svg>
            {live && [0, 1, 2, 3].map((i) => <Bubble key={i} i={i} level={level} h={h} color={f.prop} />)}
          </View>
        </Layer>
        <Layer depth={9}>
          {!full && (
            <Animated.View pointerEvents="none" style={[at(-2.500, top - 8), { width: 5, height: h + 16, backgroundColor: f.ink }, tab]}>
              <Animated.View style={[at(-9, -11), { width: 23, height: 23, borderRadius: 12, backgroundColor: f.ink, borderWidth: 4, borderColor: f.prop }, knob]} />
            </Animated.View>
          )}
        </Layer>
        <Layer depth={15}><Actor m={m} f={f} rig={rig} size={74} w={w} x={x} floor={top + h - 8} /></Layer>
      </Animated.View>
    </GestureDetector>
  );
}
/** Bubbles only rise while power is really flowing. */
function Bubble({ i, level, h, color }: { i: number; level: SharedValue<number>; h: number; color: string }) {
  const { awake } = useStage();
  const t = useLoop(true, awake, () => { 'worklet'; return withDelay(i * 620, withRepeat(withTiming(1, { duration: 2100 + i * 270, easing: Easing.in(Easing.quad) }), -1)); });
  const size = 6 + (i % 3) * 3;
  const up = useAnimatedStyle(() => ({ opacity: 0.55 * Math.min(1, t.get() * 6) * Math.min(1, (1 - t.get()) * 5), transform: [{ translateX: level.get() * (0.14 + i * 0.2) + Math.sin(t.get() * 9 + i) * 3 }, { translateY: h - t.get() * (h + 4) }] }));
  return <Animated.View style={[at(0, 0), { width: size, height: size, borderRadius: size, backgroundColor: color }, up]} />;
}

/** Tap the line and it topples like dominoes, then everyone gets back up. */
function Queue({ m, s, w, f, font }: SceneProps<'queue'>) {
  const ahead = Math.max(0, s.yours - s.serving);
  const slot = 46, first = 90, shown = Math.min(ahead, Math.max(1, Math.floor((w - first - 104) / slot)));
  const x = useGlide(first + shown * slot + 44, 700);
  const rig = useRig({ hop: 540 });
  const fall = useSharedValue(0), flip = useSharedValue(0);
  useEffect(() => { flip.set(1); flip.set(withSpring(0, { duration: 620, dampingRatio: 0.4 })); }, [s.serving, flip]);
  const { taps } = useStage();
  const topple = useTapGesture({
    enabled: taps,
    onActivate: () => {
      'worklet';
      if (fall.get() > 0) return;
      scheduleOnRN(feel.land, false);
      fall.set(withSequence(withTiming(1, { duration: 420, easing: Easing.linear }), withDelay(380, withTiming(0, { duration: 380, easing: EASE_IN_OUT }))));
    },
  });
  const board = useAnimatedStyle(() => ({ transform: [{ perspective: 220 }, { rotateX: `${flip.get() * -88}deg` }] }));
  return (
    <>
      <Layer depth={4}>
        <Art box={[30, -BLEED, 4, 56]}><Rect x={30} y={-BLEED} width={4} height={56} fill={f.ink} /></Art>
        <Animated.View pointerEvents="none" style={[at(8, 26), { width: 62, height: 38, borderRadius: 8, backgroundColor: f.ink, alignItems: 'center', justifyContent: 'center', transformOrigin: '50% 0%' }, board]}>
          <Text allowFontScaling={false} style={{ fontSize: 24, color: f.prop, fontFamily: font }}>{s.serving}</Text>
        </Animated.View>
      </Layer>
      <Layer depth={10}>
        <Art box={band(w, 88)}><Ground w={w} fill={f.soft} /><Path d={`M${-BLEED} ${FLOOR}V88H66Q74 88 74 96V${FLOOR}Z`} fill={f.ink} /></Art>
        <GestureDetector gesture={topple} touchAction="pan-y">
          <View style={[at(first, FLOOR - 62), { width: Math.max(1, shown * slot), height: 62 }]}>
            {Array.from({ length: shown }, (_, i) => {
              const number = s.yours - shown + i;
              return <Token key={number} n={number} left={i * slot} order={shown - 1 - i} count={shown} fall={fall} thud={rig.thud} f={f} font={font} />;
            })}
          </View>
        </GestureDetector>
        <Actor m={m} f={f} rig={rig} size={108} w={w} x={x} floor={FLOOR}
          onPoke={() => { 'worklet'; if (fall.get() === 0) fall.set(withDelay(330, withSequence(withTiming(1, { duration: 420, easing: Easing.linear }), withDelay(380, withTiming(0, { duration: 380, easing: EASE_IN_OUT }))))); }} />
      </Layer>
    </>
  );
}
function Token({ n, left, order, count, fall, thud, f, font }: { n: number; left: number; order: number; count: number; fall: SharedValue<number>; thud: SharedValue<number>; f: Field; font?: string }) {
  const place = useGlide(left, 520);
  const tip = useAnimatedStyle(() => {
    const own = Math.min(1, Math.max(0, fall.get() * (count + 1) - order));
    // The last one has nobody to lean on, so it falls the furthest.
    const reach = order === count - 1 ? 58 : 38;
    return { transform: [{ translateX: place.get() }, { translateY: -thud.get() * 0.5 }, { rotate: `${-own * own * reach}deg` }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[at(0, 6), { width: 38, height: 56, borderRadius: 8, backgroundColor: f.soft, justifyContent: 'center', transformOrigin: '0% 100%' }, tip]}>
      <Text allowFontScaling={false} style={{ textAlign: 'center', fontSize: 18, color: f.text ?? f.ink, fontFamily: font }}>{n}</Text>
    </Animated.View>
  );
}

/** The ball crosses the pitch once a match. A goal sends it flying. */
function Match({ m, s, w, f }: SceneProps<'match'>) {
  const stage = useStage();
  const size = 88;
  const x = useGlide(52 + (w - 104) * m.progress, 900);
  const rig = useRig({ bounce: 0.66, rollRadius: size * 0.42, hop: 640 });
  const { hop } = rig;
  const net = useSharedValue(0), before = useRef([s.homeScore, s.awayScore]);
  useEffect(() => {
    const [h, a] = before.current as [number, number];
    before.current = [s.homeScore, s.awayScore];
    const who = s.homeScore > h ? s.home : s.awayScore > a ? s.away : null;
    if (!who) return;
    feel.done();
    hop(1.15);
    net.set(withSequence(withTiming(who === s.home ? 1 : -1, { duration: 160, easing: EASE_OUT }), withSpring(0, { duration: 1100, dampingRatio: 0.25 })));
    stage.peek({ headline: 'Goal!', detail: `${who} score` });
    const t = setTimeout(() => stage.peek(null), 1900);
    return () => clearTimeout(t);
  }, [s.homeScore, s.awayScore, s.home, s.away, hop, net, stage]);
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, net.get()) * 14 }, { skewY: `${Math.max(0, net.get()) * 10}deg` }] }));
  const leftNet = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(0, net.get()) * 14 }, { skewY: `${Math.min(0, net.get()) * 10}deg` }] }));
  const mesh = (
    <Svg width={44} height={94}>
      {[0, 1, 2, 3].map((i) => <Path key={i} d={`M${i * 13 + 2} 0V94`} stroke={f.prop} strokeWidth={1.5} opacity={0.6} />)}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Path key={i} d={`M0 ${i * 15 + 2}H44`} stroke={f.prop} strokeWidth={1.5} opacity={0.6} />)}
      <Path d="M2 94V2H42V94" stroke={f.prop} strokeWidth={4} fill="none" />
    </Svg>
  );
  return (
    <>
      <Layer depth={3}>{Array.from({ length: 4 }, (_, i) => <View key={i} pointerEvents="none" style={[at(-BLEED + ((w + 48) / 4) * i, -BLEED), { width: (w + 48) / 8, height: SCENE + 48, backgroundColor: f.soft }]} />)}</Layer>
      <Layer depth={5}>
        <Art box={[w / 2 - 54, -BLEED, 108, SCENE + BLEED * 2]}><Path d={`M${w / 2} ${-BLEED}V${SCENE + BLEED}`} stroke={f.prop} strokeWidth={3} /><Circle cx={w / 2} cy={90} r={52} stroke={f.prop} strokeWidth={3} fill="none" /></Art>
        <Animated.View pointerEvents="none" style={[at(-6, FLOOR - 94), leftNet]}>{mesh}</Animated.View>
        <Animated.View pointerEvents="none" style={[at(w - 38, FLOOR - 94), right]}>{mesh}</Animated.View>
      </Layer>
      <Layer depth={11}>
        <Art box={band(w, FLOOR)}><Ground w={w} fill={f.field} /><Rect x={-BLEED} y={FLOOR} width={w + BLEED * 2} height={4} fill={f.prop} /></Art>
        <Actor m={m} f={f} rig={rig} size={size} w={w} x={x} floor={FLOOR} still pivot="middle" />
      </Layer>
    </>
  );
}

/** Your splits are the hill. Slide along them to see each kilometre. */
function Run({ m, s, w, f }: SceneProps<'run'>) {
  const stage = useStage();
  const n = Math.max(1, Math.ceil(s.goalKm)), bw = w / n, from = 46, to = w - 46;
  const paces = useMemo(() => s.splits ?? [], [s.splits]);
  const tops = useMemo(() => {
    const lo = Math.min(...paces), hi = Math.max(...paces);
    return Array.from({ length: n }, (_, i) => { const v = paces[i]; return v == null ? 26 : hi === lo ? 40 : 28 + ((hi - v) / (hi - lo)) * 34; });
  }, [paces, n]);
  const home = from + (to - from) * m.progress;
  const x = useGlide(home, 900);
  const rig = useRig({ hop: 560 });
  const under = useSharedValue(-1);
  const show = useCallback((i: number) => {
    const v = paces[i];
    stage.peek({ headline: `Kilometre ${i + 1}`, detail: v == null ? 'Not run yet' : v === Math.min(...paces) ? 'Your fastest so far' : 'Pace for this split', ...(v == null ? null : { value: `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`, unit: '/km' }) });
  }, [paces, stage]);
  const hide = useCallback(() => stage.peek(null), [stage]);
  const scrub = usePanGesture({
    activeOffsetX: SIDE, failOffsetY: UP,
    onUpdate: (e) => {
      'worklet';
      x.set(withSpring(Math.max(from - 10, Math.min(to + 10, e.x)), { duration: 220, dampingRatio: 0.85 }));
      const i = Math.max(0, Math.min(n - 1, Math.floor(e.x / bw)));
      if (i !== under.get()) { under.set(i); scheduleOnRN(show, i); scheduleOnRN(feel.tick); }
    },
    onFinalize: () => { 'worklet'; if (under.get() !== -1) { under.set(-1); x.set(withSpring(home, { duration: 700, dampingRatio: 0.75 })); scheduleOnRN(hide); } },
  });
  const y = (px: number) => {
    'worklet';
    const i = Math.max(0, Math.min(n - 1, Math.floor(px / bw))), part = px / bw - i;
    const here = tops[i]!, next = tops[Math.min(n - 1, i + 1)]!, prev = tops[Math.max(0, i - 1)]!;
    // Ease between blocks, so the shoe steps up rather than teleports.
    const blend = part > 0.7 ? here + (next - here) * ((part - 0.7) / 0.6) : part < 0.3 ? here + (prev - here) * ((0.3 - part) / 0.6) : here;
    return -Math.max(blend, part > 0.7 || part < 0.3 ? Math.min(here, Math.max(next, prev)) : 0) + 26;
  };
  return (
    <GestureDetector gesture={scrub} touchAction="pan-y">
      <Animated.View style={{ width: w, height: SCENE }}>
        <Layer depth={-4}><Dot x={w * 0.27} y={48} r={24} fill={f.soft} /></Layer>
        <Layer depth={5} thud={rig.thud} kick={0.3}>
          <Art box={[w - 68, 24, 52, SCENE - 24]}>
            <Path d={`M${w - 22} ${SCENE}V26`} stroke={f.ink} strokeWidth={5} />
            <Path d={`M${w - 20} 26H${w - 66}L${w - 55} 41L${w - 66} 56H${w - 20}Z`} fill={f.ink} />
          </Art>
        </Layer>
        <Layer depth={10}>
          {tops.map((h, i) => <Split key={i} i={i} left={i * bw} w={bw - 2} h={h} ran={i < Math.floor(s.km)} under={under} x={x} bw={bw} thud={rig.thud} f={f} />)}
          <Actor m={m} f={f} rig={rig} size={84} w={w} x={x} floor={SCENE - 26} rise={y} shadow={false} />
        </Layer>
      </Animated.View>
    </GestureDetector>
  );
}
function Split({ i, left, w, h, ran, under, x, bw, thud, f }: { i: number; left: number; w: number; h: number; ran: boolean; under: SharedValue<number>; x: SharedValue<number>; bw: number; thud: SharedValue<number>; f: Field }) {
  const top = useGlide(h, 700);
  const sink = useAnimatedStyle(() => {
    const on = Math.max(0, 1 - Math.abs(x.get() - (i + 0.5) * bw) / bw);
    return { transform: [{ translateY: 80 - top.get() + (under.get() === i ? 5 : 0) + thud.get() * on * 0.9 }] };
  });
  return <Animated.View pointerEvents="none" style={[at(left, SCENE - 80), { width: w, height: 110, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: ran ? f.prop : f.soft }, sink]} />;
}

/** The file lands tile by tile. Touch the tiles to send a wave through them. */
function Upload({ m, w, f }: SceneProps) {
  const rows = 4, size = 24, gap = 5, left = 140;
  const cols = Math.max(4, Math.floor((w - left - 14 + gap) / (size + gap)));
  const total = rows * cols, filled = Math.floor(m.progress * total + 1e-6);
  const x = useSharedValue(74);
  const rig = useRig({ hop: 520 });
  const t = useSharedValue(1), cx = useSharedValue(0), cy = useSharedValue(0);
  const { taps } = useStage();
  const touch = useTapGesture({
    enabled: taps,
    onActivate: (e) => { 'worklet'; cx.set(e.x); cy.set(e.y); t.set(0); t.set(withTiming(1, { duration: 900, easing: Easing.linear })); scheduleOnRN(feel.pickUp); },
  });
  return (
    <>
      <Layer depth={9}>
        <Floor w={w} fill={f.soft} />
        <GestureDetector gesture={touch} touchAction="pan-y">
          <View style={[at(left, FLOOR - 6 - rows * (size + gap)), { width: cols * (size + gap), height: rows * (size + gap) }]}>
            {Array.from({ length: total }, (_, i) => {
              const col = Math.floor(i / rows), row = rows - 1 - (i % rows);
              return <Tile key={i} on={i < filled} order={Math.max(0, i - filled)} left={col * (size + gap)} top={row * (size + gap)} size={size} t={t} cx={cx} cy={cy} thud={rig.thud} f={f} />;
            })}
          </View>
        </GestureDetector>
      </Layer>
      <Layer depth={13}><Actor m={m} f={f} rig={rig} size={112} w={w} x={x} floor={FLOOR + 2} /></Layer>
    </>
  );
}
function Tile({ on, left, top, size, t, cx, cy, thud, f }: { on: boolean; order: number; left: number; top: number; size: number; t: SharedValue<number>; cx: SharedValue<number>; cy: SharedValue<number>; thud: SharedValue<number>; f: Field }) {
  const land = useSharedValue(on ? 1 : 0);
  // Tiles arrive from the page's side, a beat apart.
  useEffect(() => { land.set(on ? withDelay((left * 0.5 + (90 - top)) * 1.1, withSpring(1, { duration: 560, dampingRatio: 0.55 })) : withTiming(0, { duration: 160 })); }, [on, land, left, top]);
  const wave = useAnimatedStyle(() => {
    const far = Math.hypot(left + size / 2 - cx.get(), top + size / 2 - cy.get());
    const s = t.get() * 520 - far;
    const lift = t.get() < 1 && s > 0 ? Math.exp(-s / 90) * Math.sin(s / 26) : 0;
    return { transform: [{ translateY: -lift * 13 - thud.get() * (0.35 + ((left + top) % 3) * 0.2) }, { scale: 1 + lift * 0.16 }] };
  });
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, land.get() * 3), transform: [{ translateX: (1 - land.get()) * -46 }, { translateY: (1 - land.get()) * -22 }, { rotate: `${(1 - land.get()) * -80}deg` }, { scale: 0.5 + land.get() * 0.5 }] }));
  return (
    <Animated.View pointerEvents="none" style={[at(left, top), { width: size, height: size }, wave]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 6, backgroundColor: f.soft }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 6, backgroundColor: f.ink }, fill]} />
    </Animated.View>
  );
}

export const SCENES: { [K in KitId]: ComponentType<SceneProps<K>> } = {
  food: Food, parcel: Parcel, ride: Ride, flight: Flight, service: Service,
  workout: Workout, parking: Parking, cooking: Cooking, focus: Focus, rental: Rental,
  charging: Charging, queue: Queue, match: Match, run: Run, upload: Upload,
  transfer: Transfer, transit: Transit, event: Event, medicine: Medicine, water: Water, savings: Savings,
};
