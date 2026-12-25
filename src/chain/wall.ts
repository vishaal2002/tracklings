import type { Tone } from '../everyday/logic';
import { PH, PW, type Shape } from './scissors';

export type Moment = { id: string; title: string; count: number };
export type ChainTone = Tone & { /** The far side of each fold. */ shade: string };
export const CHAIN_TONES: ChainTone[] = [
  { field: '#FFC928', ink: '#2E1500', soft: '#F0B400', prop: '#E8341C', shade: '#C92710' },
  { field: '#1F3BD1', ink: '#F3F5FF', soft: '#3D57E6', prop: '#FFD23F', shade: '#F0B90F' },
  { field: '#FF8FB5', ink: '#3A0418', soft: '#FF6F9F', prop: '#17A374', shade: '#118A61' },
  { field: '#0E6B4F', ink: '#EFFFF7', soft: '#0A5540', prop: '#FF9EC4', shade: '#F47FAF' },
  { field: '#FF5A36', ink: '#2B0A02', soft: '#FF7F61', prop: '#FFFFFF', shade: '#FFD9CC' },
  { field: '#6C28D0', ink: '#FBF5FF', soft: '#8547E0', prop: '#7BE3B5', shade: '#56CC98' },
];
export const WALL: Tone = { field: '#241A5E', ink: '#FFFFFF', soft: '#40338A', prop: '#FFD23F' };

/** One fold per moment, until the paper gets silly. After that each panel stands for a few, and the label says so. */
export const MOST = 36;
export const panels = (count: number) => { const per = Math.max(1, Math.ceil(count / MOST)); return { per, n: Math.max(1, Math.ceil(count / per)) }; };

/** Halfway up what's left of a fold. That's where the next one is holding on. */
export function hand(s: Shape, x: 0 | typeof PW) {
  let sum = 0, len = 0;
  s.outer.forEach((a, i) => { const b = s.outer[(i + 1) % s.outer.length]!; if (Math.abs(a[0] - x) < 0.05 && Math.abs(b[0] - x) < 0.05) { const d = Math.abs(a[1] - b[1]); sum += ((a[1] + b[1]) / 2) * d; len += d; } });
  return len ? sum / len : PH / 2;
}

export type Row = { who: number; first: boolean; y: number; h: number; thread: string; near: string; far: string };
/**
 * Hangs everything so that one panel is the same size everywhere. A chain that looks twice as long really is twice as many.
 */
export function hang(list: { n: number; shape: Shape }[], w: number, h: number): { unit: number; rows: Row[] } {
  const LABEL = 24, GAP = 12, fit = (u: number) => Math.max(1, Math.floor((w - 28) / u)), sag = (u: number) => 8 + u * 0.16;
  const tall = (u: number) => list.reduce((a, l) => a + LABEL + Math.ceil(l.n / fit(u)) * ((u * PH) / PW + sag(u) + GAP), 0);
  let unit = 74; while (unit > 11 && tall(unit) > h) unit -= 0.5;
  const rows: Row[] = [], per = fit(unit), z = unit / PW, dip = sag(unit), spare = Math.max(0, h - tall(unit)) / Math.max(1, list.length);
  const curve = (x: number) => 4 * dip * (x / w) * (1 - x / w);
  let y = 0;
  list.forEach((l, who) => {
    for (let r = 0, left = l.n; left > 0; r++, left -= per) {
      const m = Math.min(per, left), x0 = (w - m * unit) / 2, sides = ['', ''];
      if (!r) y += LABEL;
      for (let i = 0; i < m; i++) {
        const odd = (r * per + i) % 2 === 1, at = (p: readonly [number, number]) => { const x = x0 + i * unit + (odd ? PW - p[0] : p[0]) * z; return `${x.toFixed(1)} ${(curve(x) + p[1] * z).toFixed(1)}`; };
        sides[odd ? 1 : 0] += [l.shape.outer, ...l.shape.holes].map((q) => `M${q.map(at).join('L')}Z`).join('');
      }
      // The thread runs from the walls to the hands at each end.
      const start = r * per, a = hand(l.shape, start % 2 ? PW : 0) * z, b = hand(l.shape, (start + m - 1) % 2 ? 0 : PW) * z, x1 = x0 + m * unit;
      const run = (from: number, to: number, drop: number) => Array.from({ length: 9 }, (_, i) => { const x = from + ((to - from) * i) / 8; return `${i ? 'L' : 'M'}${x.toFixed(1)} ${(curve(x) + drop).toFixed(1)}`; }).join('');
      const high = (unit * PH) / PW + dip;
      rows.push({ who, first: !r, y, h: high, thread: run(-24, x0 + 0.5, a) + run(x1 - 0.5, w + 24, b), near: sides[0]!, far: sides[1]! });
      y += high + GAP;
    }
    y += spare;
  });
  return { unit, rows };
}

/** Rows that fill the space, everyone the same size. Measured from the middle. */
export function gather(n: number, w: number, h: number) {
  let cols = 1, s = 0;
  for (let c = 1; c <= n; c++) { const z = Math.min(w / (c * PW), h / (Math.ceil(n / c) * PH * 1.05), 1.3); if (z > s + 1e-6) { s = z; cols = c; } }
  const lines = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), m = r === lines - 1 ? n - r * cols : cols; return { x: ((i % cols) - (m - 1) / 2) * PW * s, y: (r - (lines - 1) / 2) * PH * s * 1.05, s }; });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** The finished wall as an SVG file, to share, print or make on a server. */
export function wallSvg(items: Moment[], cuts: Record<string, Shape>, { title, line, tones = CHAIN_TONES, font = 'sans-serif' }: { title: string; line: string; tones?: ChainTone[]; font?: string }) {
  const done = items.filter((m) => cuts[m.id]), W = 360, H = 480, { rows } = hang(done.map((m) => ({ n: panels(m.count).n, shape: cuts[m.id]! })), W, H - 96);
  const body = rows.map((r) => { const m = done[r.who]!, t = tones[items.indexOf(m) % tones.length]!; return `<g transform="translate(0 ${(88 + r.y).toFixed(1)})">${r.first ? `<text x="16" y="-6" font-size="13" fill="${WALL.ink}">${esc(label(m))}</text>` : ''}<path d="${r.thread}" stroke="${WALL.ink}" stroke-width="1.2" fill="none"/><path fill-rule="evenodd" d="${r.near}" fill="${t.prop}"/><path fill-rule="evenodd" d="${r.far}" fill="${t.shade}"/></g>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="0 0 ${W} ${H}" font-family="${esc(font)}"><rect width="${W}" height="${H}" fill="${WALL.field}"/><text x="16" y="48" font-size="36" font-weight="700" fill="${WALL.ink}">${esc(title)}</text><text x="17" y="70" font-size="15" fill="${WALL.ink}">${esc(line)}</text>${body}</svg>`;
}
export const label = (m: Moment) => { const { per } = panels(m.count); return `${m.count} ${m.title}${per > 1 ? `, ${per} to a panel` : ''}`; };
