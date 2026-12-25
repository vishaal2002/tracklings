/** Plain maths for the liquid set. No React, so it can be tested without a phone. */

/** Moves `poured` from one share to another in whole steps. The total can't change. */
export function transfer(from: number[], a: number, b: number, poured: number, step: number): number[] {
  'worklet';
  const move = Math.min(from[a]!, Math.max(0, Math.floor(poured / step + 1e-6) * step));
  return from.map((v, i) => (i === a ? v - move : i === b ? v + move : v));
}
/** Fair shares in whole steps. The leftover steps go to the first few. */
export function evenly(total: number, n: number, step: number): number[] {
  const units = Math.floor(total / step), each = Math.floor(units / n), extra = units - each * n, dust = total - units * step;
  return Array.from({ length: n }, (_, i) => (each + (i < extra ? 1 : 0)) * step + (i === 0 ? dust : 0));
}

/** Drops that touch mean "and". Drops that don't mean "or". No drops means everything. */
export type Mix = string[][];
export const passes = (tags: string[], mix: Mix) => mix.length === 0 || mix.some((g) => g.every((t) => tags.includes(t)));
export const lift = (mix: Mix, id: string): Mix => mix.map((g) => g.filter((x) => x !== id)).filter((g) => g.length > 0);
export const melt = (mix: Mix, id: string, into: string): Mix => {
  if (id === into) return mix;
  const rest = lift(mix, id);
  return rest.some((g) => g.includes(into)) ? rest.map((g) => (g.includes(into) ? [...g, id] : g)) : [...rest, [into, id]];
};
export const sayMix = (mix: Mix, name: (id: string) => string) => {
  const s = mix.map((g) => g.map(name).join(' and ')).join(', or ');
  return s ? s[0]!.toUpperCase() + s.slice(1) : 'Everything';
};

/** A stretch of days with some taken out. */
export type Stretch = { from: number; to: number; except: number[] };
export const daysIn = (s: Stretch) => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i).filter((d) => !s.except.includes(d));
/** Take a day out, or put it back. Taking out an end just shortens the stretch. */
export function pluck(s: Stretch, day: number): Stretch | null {
  const except = s.except.includes(day) ? s.except.filter((d) => d !== day) : [...s.except, day].sort((a, b) => a - b);
  const left = daysIn({ ...s, except });
  if (!left.length) return null;
  const from = left[0]!, to = left[left.length - 1]!;
  return { from, to, except: except.filter((d) => d > from && d < to) };
}

/** Opening hours in minutes since midnight. */
export type Block = [from: number, to: number];
export const join = (blocks: Block[]): Block[] => {
  const out: Block[] = [];
  for (const [a, b] of [...blocks].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
};
/** Cuts a break into a block. Returns null when there isn't room for one. */
export function cut(blocks: Block[], i: number, at: number, gap: number, least: number, snap: number): Block[] | null {
  const [a, b] = blocks[i]!, l = Math.round((at - gap / 2) / snap) * snap, r = l + gap;
  return l - a < least || b - r < least ? null : [...blocks.slice(0, i), [a, l], [r, b], ...blocks.slice(i + 1)];
}

/** n times spread over the day, first and last included. One goes at the start. */
export const spread = (n: number, from: number, to: number, snap: number) =>
  Array.from({ length: n }, (_, i) => Math.round((n === 1 ? from : from + ((to - from) * i) / (n - 1)) / snap) * snap);
export const clock = (m: number) => { const h = Math.floor(m / 60) % 24, r = m % 60; return `${h % 12 || 12}${r ? `:${String(r).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };
