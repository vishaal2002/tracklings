import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, crew, failing, heft, knocks, over, shared, strands, TONES } from '../src/everyday/logic';
import { pour } from '../src/everyday/pour';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

test('pouring never changes the total, whatever you do', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let run = 0; run < 4000; run++) {
    const step = 500, n = 2 + Math.floor(rnd() * 4), from = Array.from({ length: n }, () => Math.floor(rnd() * 20) * step);
    const total = sum(from), cap = Math.max(...from, Math.round((total * 0.75) / step) * step), locked = from.map(() => rnd() < 0.3), i = Math.floor(rnd() * n);
    locked[i] = false;
    const out = pour(from, locked, i, rnd() * cap * 1.4 - cap * 0.2, step, cap);
    assert.equal(sum(out), total);
    out.forEach((v, j) => { assert.ok(v >= 0 && v <= cap, `${v} of ${cap}`); assert.equal(v % step, 0); if (locked[j]) assert.equal(v, from[j]); });
  }
});
test('pouring with everything else locked does nothing', () => assert.deepEqual(pour([5, 5, 5], [false, true, true], 0, 9, 1, 10), [5, 5, 5]));
test('losing more takes more strands', () => assert.deepEqual([1, 48, 12400, 9e9].map(strands), [1, 3, 5, 6]));
test('heft runs from 0 to 1 and never past', () => { assert.equal(heft(1, 50, 60000), 0); assert.equal(heft(9e9, 50, 60000), 1); assert.ok(heft(500, 50, 60000) < heft(5000, 50, 60000)); });
test('a key fails only on the pins it cannot meet', () => assert.deepEqual(failing([9, 4, 6], [9, 5, 6]), [1]));
test('light comes through only where both are free', () => assert.deepEqual(shared([[true, true], [false, true]], [[true, false], [true, true]]), [{ day: 0, hour: 0 }, { day: 1, hour: 1 }]));
test('a side with any votes gets at least one person', () => { assert.equal(crew(0, 10), 0); assert.equal(crew(1, 1000), 1); assert.equal(crew(1000, 1000), 5); });
test('23 feels like two heavy knocks and three light taps', () => assert.deepEqual(knocks(23), ['ten', 'ten', 'one', 'one', 'one']));
test('text is readable in every tone', () => {
  for (const [name, t] of Object.entries(TONES)) {
    assert.ok(contrast(t.field, t.ink) >= 4.5, `${name} field ${contrast(t.field, t.ink).toFixed(2)}`);
    assert.ok(contrast(t.prop, over(t.prop, t)) >= 4.5, `${name} prop ${contrast(t.prop, over(t.prop, t)).toFixed(2)}`);
    assert.ok(contrast(t.soft, t.ink) >= 4.5, `${name} soft ${contrast(t.soft, t.ink).toFixed(2)}`);
  }
});
