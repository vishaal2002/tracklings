import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Ink, over, T, useWide, type Tone } from '../everyday/base';
import { feel } from '../parts/feel';
import { lift, melt, type Mix } from './logic';
import { drop, neck, skin, usePool } from './pool';

const APath = Animated.createAnimatedComponent(Path);
const R = 41, IN = 66, LINE = 100, REACH = 74;
export type Tag = { id: string; label: string };

/** Drops in a line, wrapped like words. Ones that are melted together sit closer than touching. */
function arrange(tags: Tag[], mix: Mix, w: number) {
  const bunch = (id: string) => mix.find((g) => g.includes(id));
  const seen = new Set<string>(), rows: string[][][] = [[]];
  let x = 0;
  for (const t of tags) {
    if (seen.has(t.id)) continue;
    const g = bunch(t.id) ?? [t.id], wide = R * 2 + IN * (g.length - 1);
    g.forEach((id) => seen.add(id));
    if (x && x + wide > w) { rows.push([]); x = 0; }
    rows[rows.length - 1]!.push(g); x += wide + 12;
  }
  const at = new Map<string, [number, number]>();
  rows.forEach((row, k) => { let px = 0; for (const g of row) { g.forEach((id, i) => at.set(id, [px + R + i * IN, k * LINE + R + 4 + (g.length > 1 ? (i % 2 ? 7 : -3) : 0)])); px += R * 2 + IN * (g.length - 1) + 12; } });
  return { spots: tags.flatMap((t) => [...at.get(t.id)!, R]), height: rows.length * LINE };
}

/**
 * Filters you can melt together. Two drops that touch mean "this and that". Two apart mean "this or that".
 * Tap a drop to use it, drag it onto another to combine them, pull it away to separate.
 */
export function MeltFilter({ tags, mix, onChange, tone }: { tags: Tag[]; mix: Mix; onChange: (m: Mix) => void; tone: Tone }) {
  const [w, onLayout] = useWide();
  const { spots, height } = arrange(tags, mix, w || 350), n = tags.length, key = JSON.stringify(mix);
  const on = tags.map((t) => mix.some((g) => g.includes(t.id)));
  const pool = usePool(spots, { stiff: 190, damp: 15 });
  const lit = useSharedValue(on), group = useSharedValue<number[]>([]), hand = useSharedValue(-1), near = useSharedValue(-1), home = useSharedValue(spots), sx = useSharedValue(0), sy = useSharedValue(0);
  useEffect(() => {
    lit.set(on); group.set(tags.map((t) => mix.findIndex((g) => g.includes(t.id))));
    home.set(spots); if (w) pool.aim(spots);
  }, [key, w, n]);
  const tapped = useCallback((i: number) => { const id = tags[i]!.id; feel.pickUp(); onChange(on[i] ? lift(mix, id) : [...mix, [id]]); }, [tags, on, mix, onChange]);
  const dropped = useCallback((i: number, j: number) => {
    const id = tags[i]!.id;
    if (j >= 0) { feel.land(true); onChange(melt(mix, id, tags[j]!.id)); }
    else if ((mix.find((g) => g.includes(id))?.length ?? 0) > 1) { feel.land(false); onChange([...lift(mix, id), [id]]); }
  }, [tags, mix, onChange]);
  const find = (x: number, y: number) => { 'worklet'; const p = pool.now.get(); let best = -1, d = R + 8; for (let i = 0; i < n; i++) { const k = Math.hypot(x - p[i * 3]!, y - p[i * 3 + 1]!); if (k < d) { d = k; best = i; } } return best; };
  const pan = usePanGesture({
    minDistance: 7,
    onBegin: (e) => { 'worklet'; sx.set(e.x); sy.set(e.y); },
    onActivate: () => { 'worklet'; const i = find(sx.get(), sy.get()); hand.set(i); near.set(-1); if (i >= 0) { pool.grip(i * 3, i * 3 + 3); scheduleOnRN(feel.pickUp); } },
    onUpdate: (e) => {
      'worklet';
      const i = hand.get(); if (i < 0) return;
      const g = home.get().slice(), x = g[i * 3]! + e.x - sx.get(), y = g[i * 3 + 1]! + e.y - sy.get();
      let j = -1, best = R * 1.85;
      for (let k = 0; k < n; k++) if (k !== i) { const d = Math.hypot(x - g[k * 3]!, y - g[k * 3 + 1]!); if (d < best) { best = d; j = k; } }
      if (j !== near.get()) { near.set(j); if (j >= 0) scheduleOnRN(feel.tick); }
      g[i * 3] = x; g[i * 3 + 1] = y; g[i * 3 + 2] = R + 3;
      // The one you're about to join leans in to meet you.
      if (j >= 0) { g[j * 3] = g[j * 3]! + (x - g[j * 3]!) * 0.14; g[j * 3 + 1] = g[j * 3 + 1]! + (y - g[j * 3 + 1]!) * 0.14; }
      pool.aim(g);
    },
    onDeactivate: (e) => { 'worklet'; const i = hand.get(); if (i >= 0) { pool.aim(home.get()); scheduleOnRN(dropped, i, e.canceled ? -1 : near.get()); } },
    onFinalize: () => { 'worklet'; hand.set(-1); near.set(-1); pool.grip(-1, -1); },
  });
  const tap = useTapGesture({ onActivate: (e) => { 'worklet'; const i = find(e.x, e.y); if (i >= 0) scheduleOnRN(tapped, i); } });
  const both = useCompetingGestures(pan, tap);
  const wet = useAnimatedProps(() => {
    const p = pool.now.get(), g = group.get(), l = lit.get(), h = hand.get(), q = near.get();
    let d = '';
    for (let i = 0; i < n; i++) {
      const full = l[i] || i === h || i === q;
      if (!full) continue;
      d += drop(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
      for (let j = 0; j < n; j++) {
        if (j === i || !((g[i] === g[j] && g[i]! >= 0 && i < j) || (i === h && j === q && g[i] !== g[j]))) continue;
        const x = p[j * 3]! - p[i * 3]!, y = p[j * 3 + 1]! - p[i * 3 + 1]!;
        d += neck(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, p[j * 3]!, p[j * 3 + 1]!, p[j * 3 + 2]!, skin(Math.hypot(x, y), p[i * 3 + 2]!, p[j * 3 + 2]!, REACH));
      }
    }
    return { d: d || 'M0 0' };
  });
  const dry = useAnimatedProps(() => { const p = pool.now.get(), l = lit.get(); let d = ''; for (let i = 0; i < n; i++) if (!l[i] && i !== hand.get() && i !== near.get()) d += drop(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]! - 2); return { d: d || 'M0 0' }; });
  return (
    <View onLayout={onLayout}>
      <GestureDetector gesture={both}>
        <View style={{ height }}>
          {w > 0 && <><Ink w={w + 80} h={height + 160} style={{ left: -40, top: -80 }}><G x={40} y={80}><APath animatedProps={dry} stroke={tone.soft} strokeWidth={4} fill="none" /><APath animatedProps={wet} fill={tone.prop} /></G></Ink>
            {tags.map((t, i) => {
              const mates = mix.find((g) => g.includes(t.id))?.filter((x) => x !== t.id) ?? [];
              return <Word key={t.id} i={i} pool={pool.now} hand={hand} text={t.label} c={on[i] ? over(tone.prop, tone) : tone.ink} held={over(tone.prop, tone)} on={on[i]!} hint={mates.length ? `Combined with ${mates.map((m) => tags.find((x) => x.id === m)!.label).join(' and ')}` : undefined}
                actions={[{ name: 'activate', label: on[i] ? 'Stop using' : 'Use' }, ...tags.filter((x) => x.id !== t.id && !mates.includes(x.id)).map((x) => ({ name: `with:${x.id}`, label: `Combine with ${x.label}` })), ...(mates.length ? [{ name: 'apart', label: 'Separate' }] : [])]}
                onAct={(a) => (a === 'activate' ? tapped(i) : a === 'apart' ? dropped(i, -1) : dropped(i, tags.findIndex((x) => `with:${x.id}` === a)))} />;
            })}</>}
        </View>
      </GestureDetector>
    </View>
  );
}
function Word({ i, pool, hand, text, c, held, on, hint, actions, onAct }: { i: number; pool: SharedValue<number[]>; hand: SharedValue<number>; text: string; c: string; held: string; on: boolean; hint?: string; actions: { name: string; label: string }[]; onAct: (a: string) => void }) {
  const at = useAnimatedStyle(() => { const p = pool.get(); return { zIndex: hand.get() === i ? 5 : 1, transform: [{ translateX: p[i * 3]! - R }, { translateY: p[i * 3 + 1]! - R }] }; });
  const plain = useAnimatedStyle(() => {
    // Step aside for the drop passing over it.
    const h = hand.get(), p = pool.get();
    return { opacity: h === i ? 0 : h < 0 ? 1 : Math.min(1, Math.max(0, (Math.hypot(p[h * 3]! - p[i * 3]!, p[h * 3 + 1]! - p[i * 3 + 1]!) - R * 1.1) / 18)) };
  }), up = useAnimatedStyle(() => ({ opacity: hand.get() === i ? 1 : 0 }));
  return (
    <Animated.View accessible accessibilityRole="togglebutton" accessibilityState={{ checked: on }} accessibilityLabel={text} accessibilityHint={hint} accessibilityActions={actions} onAccessibilityAction={(e) => onAct(e.nativeEvent.actionName)} style={[{ position: 'absolute', left: 0, top: 0, width: R * 2, height: R * 2, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' }, at]}>
      <Animated.View style={plain}><T s={15} b c={c} style={{ textAlign: 'center' }}>{text}</T></Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 9, right: 9 }, up]}><T s={15} b c={held} style={{ textAlign: 'center' }}>{text}</T></Animated.View>
    </Animated.View>
  );
}
