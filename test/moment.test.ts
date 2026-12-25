import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KITS, sample } from '../app/samples';
import { tonesFor } from '../src/character/tones';
import { clock, toMoment } from '../src/core/moment';
import { fieldFor } from '../src/core/palette';
import type { Status } from '../src/core/types';

const NOW = 1_800_000_000_000;
const STATUSES: Status[] = ['live', 'late', 'offline', 'paused', 'cancelled', 'failed', 'done'];
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

test('every kit, status and point in time gives complete, serialisable output', () => {
  for (const [kit] of KITS) for (const status of STATUSES) for (const p of [0, 0.13, 0.5, 0.86, 1]) {
    const m = toMoment(kit, { ...sample(kit, p, NOW), status } as never, NOW);
    const where = `${kit} ${status} ${p}`;
    assert.ok(m.headline && m.detail && m.spoken, where);
    assert.ok(m.progress >= 0 && m.progress <= 1, where);
    assert.ok(m.chip.length <= 7, `${where} chip "${m.chip}"`);
    assert.doesNotMatch(JSON.stringify(m), /NaN|undefined|Infinity|null/, where);
    assert.deepEqual(JSON.parse(JSON.stringify(m)), m, where);
  }
});

test('progress never goes backwards as time passes', () => {
  for (const [kit] of KITS) {
    if (kit === 'workout') continue; // restarts for every set
    let last = -1;
    for (let p = 0; p <= 1.0001; p += 0.02) {
      const now: number = toMoment(kit, sample(kit, Math.min(1, p), NOW), NOW).progress;
      assert.ok(now >= last - 1e-9, `${kit} at ${p}`);
      last = now;
    }
  }
});

test('finishing beats late and offline, but not cancelled', () => {
  assert.equal(toMoment('food', { step: 'delivered', status: 'late' }).status, 'done');
  assert.equal(toMoment('food', { step: 'delivered', status: 'offline' }).status, 'done');
  assert.equal(toMoment('food', { step: 'delivered', status: 'cancelled' }).status, 'cancelled');
});

test('paid time running out is a warning, not a success', () => {
  const s = { startedAt: NOW - 60000, endsAt: NOW - 1 };
  assert.equal(toMoment('parking', s, NOW).mood, 'worried');
  assert.equal(toMoment('rental', { ...s, cost: '₹40' }, NOW).status, 'live');
  assert.equal(toMoment('cooking', s, NOW).status, 'done');
});

test('stopped and paused kits do not leave a clock running', () => {
  const s = { startedAt: NOW - 1000, endsAt: NOW + 60000 };
  for (const status of ['cancelled', 'failed', 'paused'] as const) assert.equal(toMoment('focus', { ...s, status }, NOW).endsAt, undefined);
});

test('bad numbers do not break the card', () => {
  assert.equal(toMoment('upload', { doneMb: 5, totalMb: 0 }).progress, 1);
  assert.equal(toMoment('charging', { percent: NaN }).progress, 0);
  assert.equal(toMoment('queue', { yours: 5, serving: 9 }).headline, 'It’s your turn');
  assert.equal(clock(-5), '0:00');
  assert.equal(clock(3_600_000), '1:00:00');
});

test('text and faces stay readable on every colour', () => {
  for (const [kit] of KITS) for (const status of ['live', 'cancelled'] as const) {
    const f = fieldFor(kit, status), t = tonesFor(kit, status);
    assert.ok(contrast(f.ink, f.field) >= 4.5, `${kit} text ${contrast(f.ink, f.field).toFixed(2)}`);
    assert.ok(contrast(t.mark, t.base) >= 7, `${kit} face`);
  }
});
