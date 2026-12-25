import { useCallback, useEffect, useRef } from 'react';
import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * The liquid itself. Shapes are drawn as one path in one colour, so where they overlap they simply become one.
 * Every piece is wound the same way round. That's what stops overlaps from turning into holes.
 */
export function drop(x: number, y: number, rx: number, ry = rx) {
  'worklet';
  return rx < 0.4 ? '' : `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
}

/** The skin between two drops. `waist` is half its thickness in the middle. */
export function neck(ax: number, ay: number, ar: number, bx: number, by: number, br: number, waist: number) {
  'worklet';
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
  if (waist < 0.5 || d < 1 || ar < 1 || br < 1 || d <= Math.abs(ar - br)) return '';
  const ux = dx / d, uy = dy / d;
  const P = (along: number, side: number) => { 'worklet'; return `${(ax + ux * along - uy * side).toFixed(1)} ${(ay + uy * along + ux * side).toFixed(1)}`; };
  const end = (r: number) => { 'worklet'; const s = Math.min(1, waist / r), f = 0.5 + s * (Math.PI / 2 - 0.5); return [r * Math.cos(f), r * Math.sin(f), f] as const; };
  const [al, an, af] = end(ar), [bl, bn, bf] = end(br), a = al, b = d - bl, room = b - a;
  if (room <= 0) return `M${P(a, an)}L${P(b, bn)}L${P(b, -bn)}L${P(a, -an)}Z`;
  // Leave each drop along its own curve, then level out at the waist.
  const reach = (n: number, f: number) => { 'worklet'; const c = Math.cos(f); return Math.min(c < 0.02 ? room * 0.3 : (n - waist) / c, (room * 0.5) / Math.sin(f)); };
  const at = Math.max(0, reach(an, af)), bt = Math.max(0, reach(bn, bf));
  const a1 = a + at * Math.sin(af), n1 = an - at * Math.cos(af), b1 = b - bt * Math.sin(bf), n2 = bn - bt * Math.cos(bf);
  return `M${P(a, an)}C${P(a1, n1)} ${P(b1, n2)} ${P(b, bn)}L${P(b, -bn)}C${P(b1, -n2)} ${P(a1, -n1)} ${P(a, -an)}Z`;
}

/** How thick the skin is at this distance. It thins as it stretches, then lets go. */
export function skin(d: number, ar: number, br: number, reach: number) {
  'worklet';
  const t = 1 - (d - (ar + br) * 0.74) / reach;
  return t <= 0 ? 0 : Math.min(ar, br) * Math.min(0.94, t * t * 0.94);
}

/**
 * A row of numbers that chase their goals like something wet: a little late, a little past, then still.
 * One frame loop for the whole scene, and it stops when nothing is moving.
 */
export function usePool(first: number[], { stiff = 210, damp = 17 } = {}) {
  const now = useSharedValue(first), vel = useSharedValue<number[]>(first.map(() => 0)), goal = useSharedValue(first);
  const awake = useSharedValue(0), gripFrom = useSharedValue(-1), gripTo = useSharedValue(-1);
  const still = useReducedMotion();
  const engine = useRef<{ setActive: (on: boolean) => void } | null>(null);
  const wake = useCallback(() => engine.current?.setActive(true), []);
  const rest = useCallback(() => { if (!awake.get()) engine.current?.setActive(false); }, [awake]);
  const loop = useFrameCallback((f) => {
    if (!awake.get()) { scheduleOnRN(rest); return; }
    const g = goal.get(), p = now.get().slice(0, g.length), v = vel.get().slice(0, g.length), dt = Math.min(34, f.timeSincePreviousFrame ?? 16) / 2000;
    let busy = false;
    for (let i = 0; i < g.length; i++) {
      if (p[i] === undefined) p[i] = g[i]!;
      if (v[i] === undefined) v[i] = 0;
      // Whatever is under the finger keeps up with it.
      const held = i >= gripFrom.get() && i < gripTo.get(), k = held ? 1500 : stiff, c = held ? 70 : damp;
      for (let s = 0; s < 2; s++) { v[i] = v[i]! + (k * (g[i]! - p[i]!) - c * v[i]!) * dt; p[i] = p[i]! + v[i]! * dt; }
      if (still) { p[i] = g[i]!; v[i] = 0; }
      if (Math.abs(g[i]! - p[i]!) > 0.05 || Math.abs(v[i]!) > 0.6) busy = true;
    }
    if (!busy) awake.set(0);
    now.set(busy ? p : g.slice()); vel.set(v);
  }, false);
  engine.current = loop;
  useEffect(() => () => engine.current?.setActive(false), []);
  const stir = () => { 'worklet'; awake.set(1); scheduleOnRN(wake); };
  return {
    now, vel, goal,
    /** Send everything to new places. Works from either thread. */
    aim: (g: number[]) => { 'worklet'; goal.set(g); stir(); },
    /** Put things somewhere at once, for a drop that has just split off another. */
    seat: (p: number[], g: number[], v?: number[]) => { 'worklet'; now.set(p); vel.set(v ?? p.map(() => 0)); goal.set(g); stir(); },
    grip: (from: number, to: number) => { 'worklet'; gripFrom.set(from); gripTo.set(to); },
  };
}
