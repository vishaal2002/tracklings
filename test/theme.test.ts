import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KITS, sample } from '../app/samples';
import { ART } from '../src/character/art';
import { characterSvg } from '../src/character/svg';
import { tonesFor } from '../src/character/tones';
import { toMoment } from '../src/core/moment';
import { contrast, fieldFor, paint } from '../src/core/palette';
import type { Field, Status } from '../src/core/types';

const NOW = 1_800_000_000_000;
const text = (f: Field) => f.text ?? f.ink;

test('any brand colour gives a card you can read, day and night', () => {
  const steps = ['00', '33', '66', '80', '99', 'CC', 'FF'];
  for (const r of steps) for (const g of steps) for (const b of steps) for (const scheme of ['light', 'dark'] as const) {
    const f = fieldFor('food', 'live', { colors: { field: `#${r}${g}${b}` }, scheme }), t = tonesFor('food', 'live', f);
    assert.ok(contrast(text(f), f.field) >= 4.5, `text on #${r}${g}${b} ${scheme} ${contrast(text(f), f.field).toFixed(2)}`);
    assert.ok(contrast(t.mark, t.base) >= 5, `face on #${r}${g}${b} ${scheme} ${contrast(t.mark, t.base).toFixed(2)}`);
  }
});

test('every kit is readable at night, in every status', () => {
  for (const [kit] of KITS) for (const status of ['live', 'late', 'cancelled'] as Status[]) {
    const f = fieldFor(kit, status, { scheme: 'dark' }), t = tonesFor(kit, status, f);
    assert.ok(contrast(text(f), f.field) >= 4.5, `${kit} ${status} text ${contrast(text(f), f.field).toFixed(2)}`);
    assert.ok(contrast(t.mark, t.base) >= 5, `${kit} ${status} face ${contrast(t.mark, t.base).toFixed(2)}`);
  }
});

test('colours you give win, and bad ones say so', () => {
  assert.equal(fieldFor('food', 'live', { colors: { field: '#05f' } }).field, '#0055FF');
  assert.equal(fieldFor('food', 'live', { colors: { field: '#0055FF', prop: '#FFFF00' } }).prop, '#FFFF00');
  assert.equal(fieldFor('food', 'live', { colors: { soft: '#123456' } }).field, fieldFor('food', 'live').field);
  assert.equal(fieldFor('food', 'cancelled', { colors: { field: '#0055FF' } }).field, fieldFor('food', 'cancelled').field);
  assert.throws(() => paint('blue'), /hex colour/);
});

test('changed colours travel with the moment, untouched ones stay out of it', () => {
  const s = sample('food', 0.4, NOW);
  assert.equal(toMoment('food', s, NOW).paint, undefined);
  assert.equal(toMoment('food', s, NOW, { colors: { field: '#0055FF' } }).paint?.field, '#0055FF');
});

test('your words reach the card, the chip and the screen reader', () => {
  const m = toMoment('food', { step: 'nearby', eta: 2 }, NOW, { words: ({ kit }, s) => ('step' in s && s.step === 'nearby' ? { headline: `Gleich da (${kit})`, unit: 'Min.', chip: 'gleich da!' } : undefined) });
  assert.equal(m.headline, 'Gleich da (food)');
  assert.equal(m.detail, 'Head to the door');
  assert.ok(m.chip.length <= 7);
  assert.match(m.spoken, /Gleich da \(food\)\. 2 Min\./);
});

test('an event counts days first, then lets the clock take over', () => {
  const at = (ms: number) => toMoment('event', { title: 'Gig', startedAt: NOW - 1000, endsAt: NOW + ms }, NOW);
  assert.deepEqual([at(3 * 86400000).value, at(3 * 86400000).unit, at(3 * 86400000).endsAt], ['3', 'days', undefined]);
  assert.equal(at(3600000).endsAt, NOW + 3600000);
  assert.equal(at(600000).headline, 'Starting soon');
  assert.equal(at(-1).status, 'done');
});

test('an amount is never cut short on the chip', () => {
  for (const step of ['started', 'sent', 'processing', 'received'] as const) assert.doesNotMatch(toMoment('transfer', { step, amount: '₹12,40,000' }).chip, /\d/);
});

test('odd doses, glasses and goals do not break the card', () => {
  assert.equal(toMoment('medicine', { taken: 5, doses: 3 }).value, '3/3');
  assert.equal(toMoment('medicine', { taken: 0, doses: 0 }).value, '0/1');
  assert.equal(toMoment('water', { ml: NaN, goalMl: 2000 }).value, '0.0');
  assert.equal(toMoment('water', { ml: 100, goalMl: 0 }).status, 'done');
  assert.equal(toMoment('savings', { saved: -5, goal: 100 }).value, '0');
});

test('every character draws, in your colours and with your art', () => {
  for (const [kit] of KITS) assert.doesNotMatch(characterSvg(kit, 'calm'), /NaN|undefined/, kit);
  assert.ok(characterSvg('food', 'calm', 'live', paint('#0055FF')).includes(paint('#0055FF').prop));
  assert.ok(characterSvg('food', 'calm', 'live', undefined, ART.water).includes(ART.water.shapes[0]!.d));
});
