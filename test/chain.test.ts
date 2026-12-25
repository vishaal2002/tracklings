import assert from 'node:assert/strict';
import { test } from 'node:test';
import { area, blank, design, DESIGNS, folds, HOLD, outline, paper, PH, PW, snip, type Pt, type Shape } from '../src/chain/scissors';
import { CHAIN_TONES, gather, hang, label, panels, WALL, wallSvg } from '../src/chain/wall';
import { contrast } from '../src/everyday/logic';

const total = (s: Shape[]) => s.reduce((a, x) => a + paper(x), 0);
test('a straight cut across a corner drops the corner', () => {
  const c = snip(blank(), [[-5, 60], [20, 40], [65, -5]]);
  assert.equal(c.scraps.length, 1); assert.ok(paper(c.shape) < PW * PH); assert.ok(Math.abs(total([c.shape, ...c.scraps]) - PW * PH) < 5);
});
test('cutting a fold right off is refused', () => { const c = snip(blank(), [[30, -5], [32, 100], [30, 205]]); assert.equal(c.why, 'fold'); assert.equal(c.scraps.length, 0); assert.ok(!snip(blank(), [[30, -5], [32, 100], [30, 205]], false).why); });
test('a ring drawn inside punches a hole', () => { const c = snip(blank(), Array.from({ length: 20 }, (_, i): Pt => [75 + Math.cos(i / 3) * 20, 100 + Math.sin(i / 3) * 20])); assert.equal(c.shape.holes.length, 1); assert.ok(area(c.shape.holes[0]!) < 0); });
test('cutting through a hole works', () => {
  const holed = snip(blank(), Array.from({ length: 20 }, (_, i): Pt => [75 + Math.cos(i / 3) * 20, 60 + Math.sin(i / 3) * 20])).shape;
  const c = snip(holed, [[50, -5], [60, 30], [75, 60], [90, 30], [100, -5]]); assert.equal(c.shape.holes.length, 0); assert.equal(c.scraps.length, 1); assert.ok(Math.abs(total([c.shape, ...c.scraps]) - paper(holed)) < 6);
});
test('paper is never made or lost, however wildly you cut', () => {
  let seed = 5, snips = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let run = 0; run < 1500; run++) {
    let s = blank();
    for (let n = 0; n < 9; n++) {
      let x = rnd() * 200 - 25, y = rnd() * 250 - 25, a = rnd() * 6.28; const line: Pt[] = [];
      for (let i = 0; i < 40; i++) { line.push([x, y]); a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * 8; y += Math.sin(a) * 8; }
      const before = paper(s), c = snip(s, line);
      assert.ok(Math.abs(total([c.shape, ...c.scraps]) - before) < 12, `run ${run}.${n}: ${before} became ${total([c.shape, ...c.scraps])}`);
      const [l, r] = folds(c.shape.outer); assert.ok(l >= HOLD - 0.2 && r >= HOLD - 0.2); assert.ok(!outline(c.shape).includes('NaN'));
      if (c.scraps.length) snips++; s = c.shape;
    }
  }
  assert.ok(snips > 400, `${snips} cuts landed`);
});
test('every ready-made design holds together', () => DESIGNS.forEach((d, i) => { let s = blank(); d.snips.forEach((l, k) => { const c = snip(s, l, true, true); assert.ok(!c.why, `${d.name} snip ${k}: ${c.why}`); s = c.shape; }); assert.deepEqual(s, design(i)); }));

test('every panel hangs, all the same size, inside the wall', () => {
  const list = [12, 5, 18, 3, 9].map((n, i) => ({ n, shape: design(i) }));
  for (const [w, h] of [[390, 560], [320, 440], [800, 900]] as const) { const { unit, rows } = hang(list, w, h), last = rows[rows.length - 1]!; assert.ok(unit > 12); assert.ok(last.y + last.h <= h + 1, `${w}x${h}`); assert.equal(new Set(rows.map((r) => r.who)).size, 5); }
});
test('big counts share a panel, and say so', () => { assert.deepEqual(panels(12), { per: 1, n: 12 }); assert.deepEqual(panels(100), { per: 3, n: 34 }); assert.equal(label({ id: 'k', title: 'km', count: 100 }), '100 km, 3 to a panel'); });
test('the crowd fits the space', () => { for (let n = 1; n <= 36; n++) for (const p of gather(n, 354, 470)) { assert.ok(Math.abs(p.x) + (PW * p.s) / 2 <= 177.1); assert.ok(Math.abs(p.y) + (PH * p.s) / 2 <= 236); } });
test('text is readable on every paper', () => { for (const t of [...CHAIN_TONES, WALL]) { assert.ok(contrast(t.field, t.ink) >= 4.5, t.field); assert.ok(contrast(t.soft, t.ink) >= 4.5, t.soft); } });
test('the shared picture is safe to open, whatever the title says', () => { const svg = wallSvg([{ id: 'a', title: '<b>&', count: 3 }], { a: design(0) }, { title: 'Me & "you"', line: 'x' }); assert.ok(!svg.includes('<b>') && !svg.includes('NaN') && svg.includes('&amp;')); });
