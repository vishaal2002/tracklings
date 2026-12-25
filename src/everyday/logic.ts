/** Everything here is plain maths, so it can be tested without a phone. */
import type { Field } from '../core/palette';
export type Tone = Field;

/** Flat inks, like a screen print. `prop` is the one light colour in each. */
export const TONES = {
  cobalt:   { field: '#2437C4', ink: '#F3F1FF', soft: '#4457E0', prop: '#FFD54A' },
  blush:    { field: '#FFB4C8', ink: '#420A1D', soft: '#FF8DAB', prop: '#FFF3F6' },
  pine:     { field: '#0F5A3E', ink: '#E9FBF1', soft: '#1E7B57', prop: '#F8E58C' },
  sky:      { field: '#A8DBFF', ink: '#06283F', soft: '#76C0F3', prop: '#F5FBFF' },
  marigold: { field: '#FFC133', ink: '#3A2300', soft: '#EFA400', prop: '#FFF4D2' },
  plum:     { field: '#4B1D56', ink: '#FCEBFF', soft: '#70367F', prop: '#FFA275' },
  stone:    { field: '#E2DFEA', ink: '#221F2B', soft: '#C2BCD2', prop: '#FFFFFF' },
  brick:    { field: '#BF2F1D', ink: '#FFF3EE', soft: '#96200F', prop: '#FFE6DA' },
  mint:     { field: '#9AE2C3', ink: '#05301F', soft: '#66CAA0', prop: '#F1FFF8' },
  night:    { field: '#1A2342', ink: '#E9EDFF', soft: '#334273', prop: '#FFE59A' },
} satisfies Record<string, Tone>;

const lum = (hex: string) => { const c = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** The colour from this tone that reads best on top of `bg`. */
export const over = (bg: string, tone: Tone) => (contrast(bg, tone.ink) >= contrast(bg, tone.field) ? tone.ink : tone.field);

export type KeyOption = { id: string; name: string; specs: number[] };

/** Which needs an option can't meet. Pure, so you can sort by it too. */
export const failing = (specs: number[], needs: number[]) => needs.flatMap((n, i) => (n > specs[i]! ? [i] : []));

/** 1 thing holds with one strand, 10 with two, a thousand with four. */
export const strands = (losing: number) => Math.max(1, Math.min(6, 1 + Math.round(Math.log10(Math.max(1, losing)))));

/** 0 for pocket change, 1 for the most you'd ever pay here. */
export const heft = (amount: number, light: number, heavy: number) => { const v = Math.log(Math.max(light, amount) / light) / Math.log(heavy / light); return Math.min(1, Math.max(0, v)); };

/** How many people to draw for a side, out of nine on the rope. Never zero if anyone voted. */
export const crew = (votes: number, total: number) => (votes === 0 ? 0 : Math.max(1, Math.min(5, Math.round((votes / total) * 6))));

/** What a number feels like, in order: one heavy knock per ten, one light tap per one. */
export const knocks = (n: number): ('ten' | 'one')[] => [...Array.from({ length: Math.floor(n / 10) }, () => 'ten' as const), ...Array.from({ length: n % 10 }, () => 'one' as const)];

export type Slot = { day: number; hour: number };
/** free[day][hour] is true when that person is free. */
export type Free = boolean[][];
export const shared = (a: Free, b: Free): Slot[] => a.flatMap((d, day) => d.flatMap((ok, hour) => (ok && b[day]?.[hour] ? [{ day, hour }] : [])));
