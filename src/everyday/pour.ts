/**
 * Moves one amount and lets the rest make up the difference, so the total never changes.
 * Plain and testable. Works in whole steps, never goes below zero or above `cap`.
 */
export function pour(from: number[], locked: boolean[], i: number, wanted: number, step: number, cap: number): number[] {
  'worklet';
  const units = from.map((v) => Math.round(v / step));
  const top = Math.floor(cap / step + 1e-6);
  const free: number[] = [];
  for (let j = 0; j < units.length; j++) if (j !== i && !locked[j]) free.push(j);
  let d = Math.round(Math.min(cap, Math.max(0, wanted)) / step) - units[i]!;
  const room = (j: number) => { 'worklet'; return d > 0 ? units[j]! : top - units[j]!; };
  let most = 0;
  for (const j of free) most += Math.max(0, room(j));
  const size = Math.min(Math.abs(d), most, d > 0 ? Math.max(0, top - units[i]!) : units[i]!);
  if (size === 0) return units.map((u) => u * step);
  const out = units.slice();
  const sign = d > 0 ? 1 : -1;
  out[i] = units[i]! + sign * size;
  let left = size;
  const rest: { j: number; part: number }[] = [];
  for (const j of free) {
    const exact = (size * Math.max(0, room(j))) / most;
    const whole = Math.floor(exact);
    out[j] = units[j]! - sign * whole;
    left -= whole;
    rest.push({ j, part: exact - whole });
  }
  rest.sort((a, b) => b.part - a.part);
  for (let k = 0; left > 0 && k < rest.length * 2; k++) {
    const j = rest[k % rest.length]!.j;
    const next = out[j]! - sign;
    if (next >= 0 && next <= top) { out[j] = next; left--; }
  }
  return out.map((u) => u * step);
}
