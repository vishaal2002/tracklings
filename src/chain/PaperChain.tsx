import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { chance, clamp, Key, mix, T, useFont } from '../everyday/base';
import { Digits } from '../parts/Digits';
import { feel } from '../parts/feel';
import { blank, DESIGNS, outline, PH, PW, snip, type Pt, type Shape } from './scissors';
import { CHAIN_TONES, gather, hang, label, panels, WALL, wallSvg, type ChainTone, type Moment, type Row } from './wall';

const APath = Animated.createAnimatedComponent(Path);
export type PaperChainProps = {
  items: Moment[];
  /** What has been cut so far, by id. Plain JSON, so you can store it. */
  cuts: Record<string, Shape>;
  onCut: (id: string, shape: Shape) => void;
  title: string;
  onShare?: (svg: string) => void;
  onAgain?: () => void;
  tones?: ChainTone[];
};

/**
 * Turn someone's numbers into paper chains. Each count is a strip folded that many times.
 * They cut the stack with a finger and pull it open, and every one of them comes out holding hands.
 */
export function PaperChain({ items, cuts, onCut, title, onShare, onAgain, tones = CHAIN_TONES }: PaperChainProps) {
  const [box, setBox] = useState<[number, number]>([0, 0]);
  const [at, setAt] = useState(() => { const i = items.findIndex((m) => !cuts[m.id]); return i < 0 ? items.length : i; });
  const size = useCallback((e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; setBox([Math.round(width), Math.round(height)]); }, []);
  const item = items[at], tone = tones[at % tones.length]!;
  return (
    <View onLayout={size} style={{ flex: 1, overflow: 'hidden', backgroundColor: item ? tone.field : WALL.field }}>
      {box[0] > 0 && (item
        ? <Sheet key={item.id} item={item} w={box[0]} h={box[1]} tone={tone} turn={at} left={items.length - at - 1} onCut={onCut} onUp={() => setAt((x) => x + 1)} />
        : <Wall items={items} cuts={cuts} w={box[0]} h={box[1]} title={title} tones={tones} onShare={onShare} onAgain={onAgain && (() => { onAgain(); setAt(0); })} />)}
    </View>
  );
}

type Scrap = { key: number; shape: Shape; copy: number };
let scrapId = 0;

function Sheet({ item, w, h, tone, turn, left, onCut, onUp }: { item: Moment; w: number; h: number; tone: ChainTone; turn: number; left: number; onCut: (id: string, s: Shape) => void; onUp: () => void }) {
  const { n, per } = panels(item.count), still = useReducedMotion(), bold = useFont(true);
  // Sits to the left, so there's room to pull the ring to the right.
  const K = Math.min(1.4, (w - 186) / PW, (h - 330) / PH), sw = PW * K, sh = PH * K, cx = 22 + sw / 2, top = 150 + Math.max(0, (h - 330 - sh) / 2);
  const layers = Math.min(n, 9), ringAt = cx + sw / 2 + layers * 2.4 - 4, pullBy = Math.max(70, w - ringAt - 62);
  const [phase, setPhase] = useState<'folding' | 'cutting' | 'open'>('folding'), [shown, setShown] = useState(0);
  const [past, setPast] = useState<Shape[]>([blank()]), [scraps, setScraps] = useState<Scrap[]>([]), [note, setNote] = useState('');
  const shape = past[past.length - 1]!, d = useMemo(() => outline(shape), [shape]), pick = useRef(turn), auto = useRef<ReturnType<typeof setTimeout>[]>([]);
  // 1 is pulled right out, 0 is folded up flat.
  const open = useSharedValue(1), up = useSharedValue(0), shake = useSharedValue(0), line = useSharedValue<number[]>([]), felt = useSharedValue(0), y0 = useSharedValue(0);
  const busy = useSharedValue(0), rows = useSharedValue(0);
  const crowd = useMemo(() => gather(n, w - 36, h - 290), [n, w, h]);
  useEffect(() => () => auto.current.forEach(clearTimeout), []);

  // It arrives as one long strip, and counts itself as it folds.
  useEffect(() => { open.set(withDelay(420, withTiming(0, { duration: 700 + n * 42, easing: Easing.inOut(Easing.quad) }, (ok) => { if (ok) scheduleOnRN(setPhase, 'cutting'); }))); }, [n, open]);
  const count = useCallback((k: number) => { feel.tick(); setShown(Math.min(item.count, k * per)); }, [item.count, per]);
  useAnimatedReaction(() => Math.round((1 - open.get()) * n), (k, was) => { if (phase === 'folding' && k !== was && k > 0) scheduleOnRN(count, k); });
  useAnimatedReaction(() => Math.floor(clamp(open.get(), 0, 1) * n), (k, was) => { if (phase !== 'folding' && was !== null && k > was) scheduleOnRN(feel.tick); });

  const fell = useCallback((key: number) => setScraps((s) => s.filter((x) => x.key !== key)), []);
  const drop = useCallback((list: Shape[]) => setScraps((s) => [...s.slice(-14), ...list.flatMap((shape) => Array.from({ length: Math.min(3, n) }, (_, copy) => ({ key: ++scrapId, shape, copy })))]), [n]);
  const cut = useCallback((flat: number[]) => {
    const pts: Pt[] = []; for (let i = 0; i < flat.length; i += 2) pts.push([flat[i]!, flat[i + 1]!]);
    line.set([]);
    if (pts.length < 2) return;
    const c = snip(shape, pts, n > 1);
    if (c.why) {
      setNote(c.why === 'fold' ? 'Leave some fold on both sides, or the chain falls apart' : 'Cut right across to an edge, or draw a ring for a hole');
      if (c.why === 'fold') { feel.land(true); shake.set(withSequence(withTiming(1, { duration: 50 }), withSpring(0, { duration: 420, dampingRatio: 0.25 }))); }
      return;
    }
    feel.land(true); setNote(''); setPast((p) => [...p, c.shape]); drop(c.scraps);
  }, [shape, n, line, shake, drop]);
  const forMe = () => {
    auto.current.forEach(clearTimeout); auto.current = [];
    const plan = DESIGNS[pick.current++ % DESIGNS.length]!;
    let s = blank(); setPast([blank()]); setNote('');
    plan.snips.forEach((l, i) => { const c = snip(s, l, n > 1, true); s = c.shape; auto.current.push(setTimeout(() => { feel.pickUp(); setPast((p) => [...p, c.shape]); drop(c.scraps); }, 120 + i * 170)); });
  };
  const opened = useCallback(() => { feel.done(); setPhase('open'); setNote(''); onCut(item.id, shape); }, [item.id, shape, onCut]);
  // First the whole length, so you see how many there are. Then they gather round, so you see what you made.
  const pullOpen = useCallback(() => { open.set(withSpring(1, { duration: 900, dampingRatio: 0.62 })); rows.set(withDelay(1050, withSpring(1, { duration: 900, dampingRatio: 0.7 }))); opened(); }, [open, rows, opened]);

  const cutting = phase === 'cutting';
  const scissors = usePanGesture({
    enabled: cutting, minDistance: 2, shouldCancelWhenOutside: false,
    onActivate: (e) => { 'worklet'; busy.set(1); felt.set(0); line.set([(e.x - cx) / K + PW / 2, (e.y - top) / K]); },
    onUpdate: (e) => {
      'worklet';
      const l = line.get(), x = (e.x - cx) / K + PW / 2, y = (e.y - top) / K, dx = x - l[l.length - 2]!, dy = y - l[l.length - 1]!, go = Math.hypot(dx, dy);
      if (go < 3) return;
      line.set([...l, x, y]);
      if (x > 0 && x < PW && y > 0 && y < PH) { felt.set(felt.get() + go); if (felt.get() > 15) { felt.set(0); scheduleOnRN(feel.tick); } }
    },
    onFinalize: () => { 'worklet'; if (busy.get()) { busy.set(0); scheduleOnRN(cut, line.get()); } },
  });
  const pull = usePanGesture({
    enabled: cutting, activeOffsetX: [-1000, 5], shouldCancelWhenOutside: false,
    onActivate: () => { 'worklet'; y0.set(open.get()); scheduleOnRN(feel.pickUp); },
    onUpdate: (e) => { 'worklet'; open.set(clamp(y0.get() + e.translationX / pullBy, 0, 1.02)); },
    onDeactivate: (e) => { 'worklet'; if (!e.canceled && (open.get() > 0.35 || e.velocityX > 700)) scheduleOnRN(pullOpen); else open.set(withSpring(0, { duration: 420, dampingRatio: 1 })); },
  });
  const tapTab = useTapGesture({ enabled: cutting, onActivate: () => { 'worklet'; scheduleOnRN(pullOpen); } });
  const tab = useCompetingGestures(pull, tapTab);

  const stage = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() * 9 }, { translateY: -up.get() * h }, { rotate: `${up.get() * -7}deg` }] }));
  const stack = useAnimatedStyle(() => ({ opacity: open.get() < 0.004 ? 1 : 0 }));
  const live = useAnimatedProps(() => { const l = line.get(); let p = ''; for (let i = 0; i < l.length; i += 2) p += `${i ? 'L' : 'M'}${(l[i]! * K).toFixed(1)} ${(l[i + 1]! * K).toFixed(1)}`; return { d: p || 'M-9 -9' }; });
  const ring = useAnimatedStyle(() => ({ opacity: open.get() > 0.9 ? 0 : 1, transform: [{ translateX: Math.max(0, open.get()) * pullBy }] }));
  const string = useAnimatedStyle(() => ({ width: 26 + Math.max(0, open.get()) * 10 }));
  const hung = () => { feel.land(false); up.set(withTiming(1, { duration: still ? 0 : 460, easing: Easing.in(Easing.cubic) }, () => scheduleOnRN(onUp))); };
  const again = () => { setPhase('cutting'); setPast([blank()]); rows.set(withTiming(0, { duration: 260 })); open.set(withDelay(200, withTiming(0, { duration: 420 }))); };
  const hint = note || (phase === 'open' ? (n === 1 ? 'Just the one, and it counts' : `${n} of them, holding hands`) : phase === 'folding' ? 'One fold for each' : past.length > 1 ? 'Keep cutting, or pull the ring to open it' : 'Cut it with your finger');

  return (
    <View style={{ flex: 1 }}>
      <View pointerEvents="none" style={{ paddingHorizontal: 22, paddingTop: 18 }}>
        <View style={{ height: 72, flexDirection: 'row' }}><Digits value={String(shown)} size={64} color={tone.ink} fontFamily={bold.fontFamily} /></View>
        <T s={28} b c={tone.ink} style={{ letterSpacing: -0.5 }} lines={1}>{item.title}</T>
      </View>
      <GestureDetector gesture={scissors}>
        <Animated.View accessible={cutting} accessibilityLabel={`Folded paper, ${n} layers`} accessibilityActions={[{ name: 'cut', label: 'Cut a design for me' }, { name: 'open', label: 'Pull it open' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'cut' ? forMe() : pullOpen())} style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 118 }, stage]}>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: cx - sw / 2, top }, stack]}>
            <Svg width={sw + 40} height={sh + 40}>
              {Array.from({ length: layers }, (_, i) => layers - 1 - i).map((j) => <Path key={j} d={d} fillRule="evenodd" fill={j % 2 ? tone.shade : tone.prop} transform={`translate(${j * 2.4} ${j * 1.7}) scale(${K})`} />)}
              <APath animatedProps={live} stroke={tone.field} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Animated.View>
          {Array.from({ length: n }, (_, i) => <Fan key={i} i={i} n={n} d={d} open={open} K={K} w={w} top={top} cx={cx} rows={rows} spot={crowd[i]!} y0={150 + (h - 290) / 2} tone={tone} />)}
          {scraps.map((s) => <Falling key={s.key} s={s} K={K} x={cx - sw / 2} y={top} h={h} tone={tone} onGone={fell} />)}
        </Animated.View>
      </GestureDetector>
      {cutting && (
        <GestureDetector gesture={tab}>
          <Animated.View accessible accessibilityRole="button" accessibilityLabel="Pull it open" accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={pullOpen} hitSlop={{ top: 26, bottom: 26, left: 4, right: 20 }} style={[{ position: 'absolute', left: ringAt, top: top + sh / 2 - 19, flexDirection: 'row', alignItems: 'center', height: 38 }, ring]}>
            <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: tone.ink }, string]} />
            <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 7, borderColor: tone.ink, marginLeft: -2 }} />
          </Animated.View>
        </GestureDetector>
      )}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 22, right: 22, bottom: 24 }}>
        <T s={17} c={tone.ink} style={{ minHeight: 44, textAlignVertical: 'bottom' }} lines={2}>{hint}</T>
        <View style={{ flexDirection: 'row', gap: 8, height: 50, marginTop: 6 }}>
          {phase === 'open' ? <><Key label={left ? 'Hang it up' : 'See the wall'} tone={tone} onPress={hung} /><Key label="Cut it again" quiet tone={tone} onPress={again} /></>
            : cutting ? <><Key label="Cut it for me" quiet tone={tone} onPress={forMe} />{past.length > 1 && <Key label="Undo" quiet tone={tone} onPress={() => { auto.current.forEach(clearTimeout); feel.pickUp(); setNote(''); setPast((p) => (p.length > 1 ? p.slice(0, -1) : p)); }} />}</> : null}
        </View>
      </View>
    </View>
  );
}

/** One panel of the concertina. Neighbours slope opposite ways, so their edges always meet. */
const Fan = memo(function Fan({ i, n, d, open, K, w, top, cx, rows, spot, y0, tone }: { rows: SharedValue<number>; spot: { x: number; y: number; s: number }; y0: number; i: number; n: number; d: string; open: SharedValue<number>; K: number; w: number; top: number; cx: number; tone: ChainTone }) {
  const odd = i % 2 === 1, front = i === 0;
  const at = useAnimatedStyle(() => {
    const o = open.get(), u = o < 1 ? 1 - (1 - Math.max(0, o)) * (1 - Math.max(0, o)) : 1 + (o - 1) * 0.5;
    // The camera pulls back as the chain gets longer than the screen.
    const s = Math.min(K, (w - 24) / (n * PW * Math.max(u, 0.03))), wide = PW * s * u, mid = Math.max(cx + (w / 2 - cx) * Math.min(1, o * 3), 12 + (n * wide) / 2);
    const g = rows.get(), z = mix(s, spot.s, g), face = front ? Math.max(u, 1 - o * 13) : u, lean = (1 - Math.min(1, u)) * 15 * (odd ? -1 : 1);
    return { opacity: o < 0.004 ? 0 : 1, zIndex: front && o < 0.12 ? 2 : 1, transform: [{ translateX: mix(mid + (i - (n - 1) / 2) * wide, w / 2 + spot.x, g) - PW / 2 }, { translateY: mix(top + (PH * K) / 2, y0 + spot.y, g) - PH / 2 }, { skewY: `${lean}deg` }, { scaleX: Math.max(0.004, z * face) * (odd ? -1 : 1) }, { scaleY: z }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: PW, height: PH }, at]}><Svg width={PW} height={PH}><Path d={d} fillRule="evenodd" fill={odd ? tone.shade : tone.prop} /></Svg></Animated.View>;
});

/** Every layer loses the same scrap, so a few copies flutter down together. */
const Falling = memo(function Falling({ s, K, x, y, h, tone, onGone }: { s: Scrap; K: number; x: number; y: number; h: number; tone: ChainTone; onGone: (k: number) => void }) {
  const t = useSharedValue(0), side = chance(s.key, 3) - 0.5, d = useMemo(() => outline(s.shape), [s.shape]);
  const mid = useMemo(() => { const o = s.shape.outer; return [o.reduce((a, p) => a + p[0], 0) / o.length, o.reduce((a, p) => a + p[1], 0) / o.length] as const; }, [s.shape]);
  useEffect(() => { t.set(withDelay(s.copy * 55, withTiming(1, { duration: 900 + chance(s.key, 5) * 300, easing: Easing.in(Easing.quad) }, () => scheduleOnRN(onGone, s.key)))); }, [t, s, onGone]);
  const go = useAnimatedStyle(() => { const v = t.get(); return { transform: [{ translateX: x + side * 150 * v + Math.sin(v * 9 + s.copy) * 12 * v }, { translateY: y + v * h }, { rotate: `${side * 260 * v}deg` }, { scaleX: Math.cos(v * 5 * (1 + Math.abs(side))) }] }; });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: PW * K, height: PH * K, transformOrigin: [mid[0] * K, mid[1] * K, 0] }, go]}><Svg width={PW * K} height={PH * K}><Path d={d} fillRule="evenodd" fill={s.copy % 2 ? tone.shade : tone.prop} transform={`scale(${K})`} /></Svg></Animated.View>;
});

function Wall({ items, cuts, w, h, title, tones, onShare, onAgain }: { items: Moment[]; cuts: Record<string, Shape>; w: number; h: number; title: string; tones: ChainTone[]; onShare?: (svg: string) => void; onAgain?: () => void }) {
  const done = items.filter((m) => cuts[m.id]), HEAD = 118, FOOT = onShare || onAgain ? 88 : 20, total = done.reduce((a, m) => a + m.count, 0), line = `${total} moments on ${done.length} ${done.length === 1 ? 'chain' : 'chains'}`;
  const { rows } = useMemo(() => hang(done.map((m) => ({ n: panels(m.count).n, shape: cuts[m.id]! })), w, h - HEAD - FOOT), [cuts, w, h, FOOT]);
  const fy = useSharedValue(-999), vx = useSharedValue(0);
  // Brush the chains and they swing.
  const brush = usePanGesture({ minDistance: 2, onUpdate: (e) => { 'worklet'; fy.set(e.y - HEAD); vx.set(e.velocityX); }, onFinalize: () => { 'worklet'; fy.set(-999); } });
  const regular = useFont().fontFamily;
  return (
    <GestureDetector gesture={brush}>
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 22, paddingTop: 20, height: HEAD }}><T s={44} b c={WALL.ink} lines={1} style={{ letterSpacing: -1 }}>{title}</T><T s={17} c={WALL.ink}>{line}</T></View>
        {rows.map((r, i) => <Hung key={i} i={i} r={r} m={done[r.who]!} w={w} tone={tones[items.indexOf(done[r.who]!) % tones.length]!} top={HEAD} fy={fy} vx={vx} />)}
        <View style={{ position: 'absolute', left: 22, bottom: 24, flexDirection: 'row', gap: 8 }}>
          {onShare && <Key label="Share the wall" tone={WALL} onPress={() => onShare(wallSvg(items, cuts, { title, line, tones, font: regular }))} />}
          {onAgain && <Key label="Start again" quiet tone={WALL} onPress={onAgain} />}
        </View>
      </View>
    </GestureDetector>
  );
}
function Hung({ i, r, m, w, tone, top, fy, vx }: { i: number; r: Row; m: Moment; w: number; tone: ChainTone; top: number; fy: SharedValue<number>; vx: SharedValue<number> }) {
  const y = useSharedValue(-top - r.y - r.h - 60), sway = useSharedValue(0);
  useEffect(() => { y.set(withDelay(120 + i * 110, withSpring(0, { duration: 900, dampingRatio: 0.55 }))); sway.set(withDelay(160 + i * 110, withSequence(withTiming(i % 2 ? 5 : -5, { duration: 200 }), withSpring(0, { duration: 1500, dampingRatio: 0.16 })))); }, [i, y, sway]);
  useAnimatedReaction(() => fy.get() > r.y - 8 && fy.get() < r.y + r.h + 8, (on, was) => { if (on && !was) { sway.set(withSequence(withTiming(clamp(-vx.get() * 0.012, -11, 11), { duration: 110 }), withSpring(0, { duration: 1700, dampingRatio: 0.14 }))); scheduleOnRN(feel.pickUp); } });
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { skewX: `${sway.get()}deg` }] }));
  return (
    <>
      <Animated.View accessible accessibilityLabel={r.first ? label(m) : undefined} pointerEvents="none" style={[{ position: 'absolute', left: -20, top: top + r.y, width: w + 40, height: r.h + 6, transformOrigin: '50% 0%' }, move]}>
        <Svg width={w + 40} height={r.h + 6} viewBox={`-20 0 ${w + 40} ${r.h + 6}`}><Path d={r.thread} stroke={WALL.ink} strokeWidth={1.6} fill="none" /><Path d={r.near} fillRule="evenodd" fill={tone.prop} /><Path d={r.far} fillRule="evenodd" fill={tone.shade} /></Svg>
      </Animated.View>
      {r.first && <View pointerEvents="none" style={{ position: 'absolute', left: 22, right: 22, top: top + r.y - 22 }}><T s={14} b c={WALL.ink} lines={1}>{label(m)}</T></View>}
    </>
  );
}
