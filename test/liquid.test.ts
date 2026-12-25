import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, cut, daysIn, evenly, join, lift, melt, passes, pluck, sayMix, spread, transfer, type Block } from '../src/liquid/logic';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
test('pouring never makes or loses money', () => {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let a = [2405, 0, 0, 0];
  for (let i = 0; i < 5000; i++) { const s = Math.floor(rnd() * 4), t = (s + 1 + Math.floor(rnd() * 3)) % 4; a = transfer(a, s, t, rnd() * 900 - 50, 10); assert.equal(sum(a), 2405); a.forEach((v) => assert.ok(v >= 0)); }
});
test('an even split adds up, even when it cannot be even', () => { for (const [t, n, s] of [[2400, 4, 10], [1000, 3, 10], [2405, 4, 10], [7, 3, 1]] as const) assert.equal(sum(evenly(t, n, s)), t); assert.deepEqual(evenly(1000, 3, 10), [340, 330, 330]); });
test('melted means and, apart means or', () => {
  assert.ok(passes([], [])); assert.ok(!passes(['a'], [['a', 'b']])); assert.ok(passes(['a'], [['a'], ['b']])); assert.ok(passes(['a', 'b'], [['a', 'b']]));
  assert.deepEqual(melt([['a'], ['b']], 'b', 'a'), [['a', 'b']]); assert.deepEqual(melt([], 'b', 'a'), [['a', 'b']]); assert.deepEqual(lift([['a', 'b']], 'a'), [['b']]); assert.deepEqual(melt([['a', 'b']], 'b', 'a'), [['a', 'b']]);
  assert.equal(sayMix([['veg', 'spicy'], ['new']], (x) => x), 'Veg and spicy, or new');
});
test('plucking a day leaves a gap, and plucking an end shortens it', () => {
  const s = { from: 12, to: 15, except: [] };
  assert.deepEqual(daysIn(pluck(s, 13)!), [12, 14, 15]); assert.deepEqual(pluck(pluck(s, 13)!, 13), s);
  assert.deepEqual(pluck(pluck(s, 13)!, 12), { from: 14, to: 15, except: [] }); assert.equal(pluck({ from: 3, to: 3, except: [] }, 3), null);
});
test('cutting makes a break, and refuses when there is no room', () => {
  assert.deepEqual(cut([[540, 1200]], 0, 870, 60, 60, 30), [[540, 840], [900, 1200]]);
  assert.equal(cut([[540, 660]], 0, 600, 60, 60, 30), null); assert.equal(cut([[540, 1200]], 0, 560, 60, 60, 30), null);
  assert.deepEqual(join([[900, 1200], [540, 900]] as Block[]), [[540, 1200]]);
});
test('times spread across the day', () => { assert.deepEqual(spread(1, 480, 1320, 15), [480]); assert.deepEqual(spread(3, 480, 1320, 15), [480, 900, 1320]); assert.equal(clock(0), '12am'); assert.equal(clock(765), '12:45pm'); });
