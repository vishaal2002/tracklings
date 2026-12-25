/**
 * Cutting folded paper. Real outlines, not pixels, so edges stay crisp at any size.
 * A shape is one outline and any holes in it. The left and right edges are folds: cut through one completely and the chain falls apart.
 */
export type Pt = [number, number];
export type Shape = { outer: Pt[]; holes: Pt[][] };
export const PW = 150, PH = 200;
/** How much fold has to survive on each side to hold the chain together. */
export const HOLD = 16;
const NEAR = 26;

export const blank = (): Shape => ({ outer: [[0, 0], [PW, 0], [PW, PH], [0, PH]], holes: [] });
export const area = (r: Pt[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const paper = (s: Shape) => Math.abs(area(s.outer)) - s.holes.reduce((a, h) => a + Math.abs(area(h)), 0);
export function within(p: Pt, r: Pt[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i]!, b = r[j]!; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
export const onPaper = (p: Pt, s: Shape) => within(p, s.outer) && !s.holes.some((h) => within(p, h));
const gap = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const facing = (r: Pt[], up: boolean) => (area(r) > 0 === up ? r : r.slice().reverse());

/** How much of each fold an outline still has. */
export function folds(r: Pt[]): [number, number] {
  let l = 0, q = 0;
  for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!, d = Math.abs(a[1] - b[1]); if (Math.abs(a[0]) < 0.05 && Math.abs(b[0]) < 0.05) l += d; if (Math.abs(a[0] - PW) < 0.05 && Math.abs(b[0] - PW) < 0.05) q += d; }
  return [l, q];
}
function nearest(p: Pt, r: Pt[]): [number, Pt] {
  let best = 1e9, at: Pt = p;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0, q: Pt = [a[0] + dx * t, a[1] + dy * t], d = gap(p, q);
    if (d < best) { best = d; at = q; }
  }
  return [best, at];
}
type Hit = { k: number; t: number; ring: number; edge: number; u: number; p: Pt };
/** The next place the line crosses any edge, after a given point along it. Ring -1 is the outline. */
function next(line: Pt[], s: Shape, k0: number, t0: number): Hit | null {
  for (let k = k0; k < line.length - 1; k++) {
    const a = line[k]!, b = line[k + 1]!, rx = b[0] - a[0], ry = b[1] - a[1];
    let best: Hit | null = null;
    for (let ring = -1; ring < s.holes.length; ring++) {
      const r = ring < 0 ? s.outer : s.holes[ring]!;
      for (let e = 0; e < r.length; e++) {
        const c = r[e]!, d = r[(e + 1) % r.length]!, sx = d[0] - c[0], sy = d[1] - c[1], x = rx * sy - ry * sx;
        if (Math.abs(x) < 1e-12) continue;
        const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / x, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / x;
        if (t <= (k === k0 ? t0 + 1e-6 : 0) || t > 1 || u < 0 || u >= 1) continue;
        if (!best || t < best.t) best = { k, t, ring, edge: e, u, p: [c[0] === d[0] ? c[0] : a[0] + rx * t, c[1] === d[1] ? c[1] : a[1] + ry * t] };
      }
    }
    if (best) return best;
  }
  return null;
}
/** The points of an outline going forward from one crossing to another. */
function round(r: Pt[], from: Hit, to: Hit): Pt[] {
  if (from.edge === to.edge && to.u >= from.u) return [];
  const out: Pt[] = [];
  for (let i = from.edge; ; ) { i = (i + 1) % r.length; out.push(r[i]!); if (i === to.edge) break; }
  return out;
}
const neat = (r: Pt[]) => r.filter((p, i) => gap(p, r[(i + r.length - 1) % r.length]!) > 1e-4);

export type Cut = { shape: Shape; scraps: Shape[]; why?: 'fold' | 'short' };

/** Evens a shaky finger out a little, but keeps its corners. */
export function steady(line: Pt[]): Pt[] {
  const thin: Pt[] = [];
  for (const p of line) if (!thin.length || gap(p, thin[thin.length - 1]!) >= 4) thin.push(p);
  if (thin.length < 4) return thin;
  return thin.map((p, i) => { const a = thin[i - 1], b = thin[i + 1]; if (!a || !b) return p; const v = ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / (gap(a, p) * gap(p, b) || 1); return v < 0.35 ? p : [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; });
}
/** Where a line first crosses itself, as a closed loop. */
function loopOf(line: Pt[]): Pt[] | null {
  for (let j = 2; j < line.length - 1; j++) for (let i = 0; i < j - 1; i++) {
    const a = line[i]!, b = line[i + 1]!, c = line[j]!, d = line[j + 1]!, x = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(x) < 1e-9) continue;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / x, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ...line.slice(i + 1, j + 1)];
  }
  return line.length > 5 && gap(line[0]!, line[line.length - 1]!) < NEAR ? line : null;
}
/** Takes the loops out of a line, so a cut never crosses itself. */
function unloop(line: Pt[]): Pt[] {
  const out = line.slice();
  for (let guard = 0; guard < 40; guard++) {
    let found = false;
    for (let j = 2; j < out.length - 1 && !found; j++) for (let i = 0; i < j - 1 && !found; i++) {
      const a = out[i]!, b = out[i + 1]!, c = out[j]!, d = out[j + 1]!, x = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(x) < 1e-9) continue;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / x, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { out.splice(i + 1, j - i, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); found = true; }
    }
    if (!found) break;
  }
  return out;
}

/** One snip. `chained` is false for a single panel, which has no neighbours to stay joined to. */
export function snip(from: Shape, raw: Pt[], chained = true, exact = false): Cut {
  const none = (why: 'fold' | 'short'): Cut => ({ shape: from, scraps: [], why });
  let line = exact ? raw : steady(raw);
  if (line.length < 2) return none('short');
  const last = () => line[line.length - 1]!;
  const reach = (p: Pt): Pt | null => { const [d, q] = nearest(p, from.outer); return d < NEAR ? [q[0] + ((q[0] - p[0]) / (d || 1)) * 3, q[1] + ((q[1] - p[1]) / (d || 1)) * 3] : null; };
  // Drawn as a ring inside the paper: that punches a hole.
  if (onPaper(line[0]!, from)) {
    const ring = loopOf(line);
    if (ring && Math.abs(area(ring)) > 25 && ring.every((p) => onPaper(p, from)) && from.holes.every((h) => !within(h[0]!, ring) || h.every((p) => within(p, ring)))) {
      const gone = from.holes.filter((h) => within(h[0]!, ring)), kept = from.holes.filter((h) => !gone.includes(h));
      return { shape: { outer: from.outer, holes: [...kept, facing(ring, false)] }, scraps: [{ outer: facing(ring, true), holes: gone }] };
    }
    const q = reach(line[0]!); if (q) line = [q, ...line];
  }
  if (onPaper(last(), from)) { const q = reach(last()); if (q) line = [...line, q]; }
  line = unloop(line);
  let s: Shape = { outer: from.outer, holes: from.holes }, open: Hit | null = null, k = 0, t = 0;
  /** A cut that has reached a hole but not the far edge yet. It has two sides, because it goes round the hole both ways. */
  type Through = { start: Hit; left: Pt[]; right: Pt[]; at: Hit; used: Pt[][] };
  let through = null as Through | null;
  const scraps: Shape[] = [];
  for (let guard = 0; guard < 80; guard++) {
    const h = next(line, s, k, t);
    if (!h) break;
    k = h.k; t = h.t;
    // Look just past the edge rather than counting edges, so brushing a corner can't turn inside into outside.
    const a = line[k]!, b = line[k + 1]!, far = gap(a, b) || 1, enters = onPaper([h.p[0] + ((b[0] - a[0]) / far) * 0.03, h.p[1] + ((b[1] - a[1]) / far) * 0.03], s);
    if (enters === !!open) continue;
    const ringOf = (i: number) => (i < 0 ? s.outer : s.holes[i]!);
    if (!open) {
      if (h.ring < 0) through = null;
      else if (through) {
        const r = ringOf(h.ring);
        if (r !== through.used[through.used.length - 1]) through = null;
        else { through.left.push(...round(r, through.at, h)); through.right.push(...round(r, h, through.at).reverse()); }
      }
      open = h; continue;
    }
    const path: Pt[] = [open.p, ...line.slice(open.k + 1, h.k + 1), h.p], back = path.slice().reverse();
    if (h.ring < 0 && (open.ring < 0 || through)) {
      const go: Pt[] = through ? [...through.left, ...path] : path, come: Pt[] = through ? [...through.right, ...path].reverse() : back, start: Hit = through ? through.start : open, used: Pt[][] = through ? through.used : [];
      const one = neat([...go, ...round(s.outer, h, start)]), two = neat([...come, ...round(s.outer, start, h)]);
      const ok = (q: Pt[]) => { const [l, r] = folds(q); return !chained || (l >= HOLD && r >= HOLD); };
      const pair = [one, two].sort((x, y) => Math.abs(area(y)) - Math.abs(area(x))), keep = pair.find(ok);
      if (!keep) return none('fold');
      const lose = keep === pair[0] ? pair[1]! : pair[0]!, left = s.holes.filter((q) => !used.includes(q)), gone = left.filter((q) => within(q[0]!, lose));
      s = { outer: keep, holes: left.filter((q) => !gone.includes(q)) };
      if (Math.abs(area(lose)) > 1) scraps.push({ outer: lose, holes: gone });
      through = null;
    } else if (open.ring === h.ring) {
      const r = ringOf(h.ring), one = neat([...path, ...round(r, h, open)]), two = neat([...back, ...round(r, open, h)]), [big, small] = Math.abs(area(one)) > Math.abs(area(two)) ? [one, two] : [two, one], gone = s.holes.filter((q, i) => i !== h.ring && within(q[0]!, small));
      s = { outer: s.outer, holes: [...s.holes.filter((q, i) => i !== h.ring && !gone.includes(q)), facing(big, false)] };
      if (Math.abs(area(small)) > 1) scraps.push({ outer: facing(small, true), holes: gone });
      through = null;
    } else if (h.ring >= 0 && (open.ring < 0 || through)) {
      const r = ringOf(h.ring);
      if (through?.used.includes(r)) through = null;
      else through = through ? { ...through, left: [...through.left, ...path], right: [...through.right, ...path], at: h, used: [...through.used, r] } : { start: open, left: path.slice(), right: path.slice(), at: h, used: [r] };
    } else through = null;
    open = null;
  }
  if (!scraps.length) return none('short');
  const tidy = (r: Pt[]): Pt[] => r.map(([x, y]) => [Math.abs(x) < 0.05 ? 0 : Math.abs(x - PW) < 0.05 ? PW : Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  return { shape: { outer: tidy(s.outer), holes: s.holes.map(tidy) }, scraps };
}

export const outline = (s: Shape) => [s.outer, ...s.holes].map((r) => `M${r.map((p) => `${p[0]} ${p[1]}`).join('L')}Z`).join('');

const ring = (x: number, y: number, r: number, ry = r): Pt[] => Array.from({ length: 17 }, (_, i) => [x + Math.cos((i / 16) * 6.283) * r, y + Math.sin((i / 16) * 6.283) * ry]);
/** Curves for the ready-made designs. */
const bend = (p: Pt[]): Pt[] => p.flatMap((b, i) => { const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c; return !c || !d ? [b] : Array.from({ length: 6 }, (_, k): Pt => { const t = k / 6, f = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); return [f(0), f(1)]; }); });
/** Snips for anyone who'd rather not hold the scissors. */
export const DESIGNS: { name: string; snips: Pt[][] }[] = [
  { name: 'People', snips: [bend([[-4, 88], [30, 90], [58, 82], [62, 72], [48, 56], [44, 36], [54, 14], [75, 6], [96, 14], [106, 36], [102, 56], [88, 72], [92, 82], [120, 90], [154, 88]]), bend([[-4, 116], [30, 118], [44, 126], [40, 160], [30, 204]]), bend([[154, 116], [120, 118], [106, 126], [110, 160], [120, 204]]), bend([[64, 204], [68, 172], [75, 160], [82, 172], [86, 204]]), ring(64, 36, 5.5), ring(86, 36, 5.5), bend([[62, 48], [75, 54], [88, 48], [75, 62], [62, 48]])] },
  { name: 'Houses', snips: [[[-4, 84], [20, 62], [75, 8], [130, 62], [154, 84]], [[54, 204], [54, 156], [62, 142], [75, 138], [88, 142], [96, 156], [96, 204]], [[22, 98], [48, 98], [48, 124], [22, 124], [22, 98]], [[102, 98], [128, 98], [128, 124], [102, 124], [102, 98]], ring(75, 62, 13)] },
  { name: 'Cats', snips: [[[-4, 96], [16, 92], [24, 52], [30, 12], [56, 40], [75, 37], [94, 40], [120, 12], [126, 52], [134, 92], [154, 96]], bend([[-4, 140], [18, 142], [30, 160], [30, 204]]), bend([[154, 140], [132, 142], [120, 160], [120, 204]]), bend([[52, 204], [58, 176], [75, 168], [92, 176], [98, 204]]), ring(55, 72, 7, 9), ring(95, 72, 7, 9), [[68, 92], [82, 92], [75, 101], [68, 92]]] },
  { name: 'Hearts', snips: [bend([[-4, 60], [16, 34], [44, 20], [75, 42], [106, 20], [134, 34], [154, 60]]), bend([[-4, 108], [24, 140], [75, 192], [126, 140], [154, 108]]), bend([[75, 82], [58, 66], [44, 78], [54, 102], [75, 126], [96, 102], [106, 78], [92, 66], [75, 82]])] },
  { name: 'Lanterns', snips: [bend([[-4, 74], [30, 66], [52, 30], [56, -4]]), bend([[154, 74], [120, 66], [98, 30], [94, -4]]), bend([[-4, 126], [30, 134], [50, 168], [54, 204]]), bend([[154, 126], [120, 134], [100, 168], [96, 204]]), [[75, 62], [94, 100], [75, 138], [56, 100], [75, 62]], ring(28, 100, 7), ring(122, 100, 7), ring(75, 34, 6), ring(75, 168, 6)] },
];
export const design = (i: number, chained = true) => DESIGNS[i % DESIGNS.length]!.snips.reduce((s, l) => snip(s, l, chained, true).shape, blank());
