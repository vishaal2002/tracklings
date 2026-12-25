import type { Field, KitId, Scheme, Status } from './types';
export type { Field } from './types';

/** One enamel-sign field per kit. `ink` is that hue taken dark (or light), never plain grey. */
export const FIELDS: Record<KitId, Field> = {
  food:     { field: '#FF7F5C', ink: '#3B0D02', soft: '#E9623E', prop: '#FFE1C2' },
  parcel:   { field: '#DDAE72', ink: '#33200A', soft: '#C4925A', prop: '#F7E3C4' },
  ride:     { field: '#FFCB2E', ink: '#352600', soft: '#E5AE0C', prop: '#FFF0BC' },
  flight:   { field: '#86C5FF', ink: '#04233F', soft: '#62ABEC', prop: '#F2F9FF' },
  service:  { field: '#54CDB4', ink: '#032C25', soft: '#33B198', prop: '#D8FAF1' },
  workout:  { field: '#FF8DB6', ink: '#410A22', soft: '#EC6C9B', prop: '#FFE3EE' },
  parking:  { field: '#87A5FF', ink: '#0B1B52', soft: '#6586EC', prop: '#E8EEFF' },
  cooking:  { field: '#FFA541', ink: '#3A1C00', soft: '#EA8A1F', prop: '#FFE9C9' },
  // On dark cards the ink is light, so faces need their own dark.
  focus:    { field: '#262E63', ink: '#E7E9FF', soft: '#3B4585', prop: '#FFD98A', face: '#2B1B05' },
  rental:   { field: '#97D35B', ink: '#16300A', soft: '#78B83B', prop: '#EDFBD9' },
  charging: { field: '#4ADB9C', ink: '#03301D', soft: '#2CBF81', prop: '#E0FFF0' },
  queue:    { field: '#C8B2FF', ink: '#251152', soft: '#AB90F0', prop: '#F6F1FF' },
  match:    { field: '#1D7349', ink: '#E9FBEF', soft: '#2F8C5E', prop: '#FFFFFF', face: '#0A2D1B' },
  run:      { field: '#B93A22', ink: '#FFEDE6', soft: '#D05339', prop: '#FFD5C4', face: '#3D0D03' },
  upload:   { field: '#DDE2F1', ink: '#1A2140', soft: '#BCC5DF', prop: '#FFFFFF' },
  transfer: { field: '#F2E2A6', ink: '#12352A', soft: '#DCC677', prop: '#FFC24A', shade: '#EC9A2C' },
  transit:  { field: '#2C5C8C', ink: '#E8F3FF', soft: '#4377A9', prop: '#FFD45C', face: '#2A1D00', shade: '#EDAA28' },
  event:    { field: '#6A2C5B', ink: '#FFE9F7', soft: '#A03E72', prop: '#FFD9B8', face: '#3A0F2F', shade: '#F0AE8E' },
  medicine: { field: '#E3A2EC', ink: '#3A0C43', soft: '#CB7FD6', prop: '#FBEBFE' },
  water:    { field: '#A5ECEF', ink: '#03333B', soft: '#38BFCB', prop: '#F0FEFF', shade: '#8CD0DD' },
  savings:  { field: '#C9DA55', ink: '#27310A', soft: '#AABD34', prop: '#FFC4CB', shade: '#F495A5' },
};

/** When tracking stops for a bad reason, the colour drains out of the card. */
const DRAINED: Field = { field: '#CBC9CE', ink: '#29272E', soft: '#AFACB5', prop: '#EFEDF1' };

const parts = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a: string, b: string, t: number): string {
  const q = parts(b);
  return '#' + parts(a).map((v, i) => Math.round(v * (1 - t) + q[i]! * t).toString(16).padStart(2, '0')).join('');
}
const light = (h: string) => parts(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i]!, 0);
export const contrast = (a: string, b: string) => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Pushes `color` toward black or white until it can be read on `on`. */
function readable(color: string, on: string, least: number): string {
  const end = contrast('#000000', on) > contrast('#FFFFFF', on) ? '#000000' : '#FFFFFF';
  let c = color;
  for (let i = 0; i < 20 && contrast(c, on) < least; i++) c = mix(c, end, 0.18);
  return contrast(c, on) < least ? end : c;
}

/** One brand colour in, a whole readable card out. Takes #RGB or #RRGGBB. */
export function paint(color: string): Field {
  const hex = color.replace(/^#?([\da-f])([\da-f])([\da-f])$/i, '#$1$1$2$2$3$3');
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error(`Tracklings: "${color}" isn't a hex colour like #0055FF.`);
  const field = hex.toUpperCase(), dark = contrast('#FFFFFF', field) > contrast('#000000', field);
  const ink = readable(mix(field, dark ? '#FFFFFF' : '#000000', dark ? 0.88 : 0.78), field, dark ? 4.5 : 7);
  const prop = mix(field, '#FFFFFF', 0.84);
  const face = readable(mix(field, '#000000', 0.76), prop, 7);
  return { field, ink, soft: mix(field, dark ? '#FFFFFF' : ink, 0.17), prop, face };
}

/** The same sign with the lights off: still its own colour, no longer glowing. */
function night(f: Field): Field {
  const face = f.face ?? f.ink, shade = f.shade && { shade: mix(f.shade, face, 0.16) };
  if (contrast('#FFFFFF', f.field) > contrast('#000000', f.field)) return { ...f, field: mix(f.field, '#000000', 0.34), soft: mix(f.soft, '#000000', 0.3), face, ...shade };
  const field = mix(f.field, f.ink, 0.66), prop = mix(f.prop, f.ink, 0.1);
  return { field, ink: mix(f.ink, '#000000', 0.45), soft: mix(f.soft, f.ink, 0.42), prop, text: readable(prop, field, 5), face, ...shade };
}

/** The colours for a card, after your changes, the time of day and bad news. */
export function fieldFor(kit: KitId, status: Status, { colors, scheme }: { colors?: Partial<Field>; scheme?: Scheme } = {}): Field {
  const stopped = status === 'cancelled' || status === 'failed' || status === 'offline';
  // Give one colour and the rest follow it. Give more and yours win.
  const own = colors?.field ? { ...paint(colors.field), ...colors, field: paint(colors.field).field } : { ...FIELDS[kit], ...(colors?.prop && { shade: undefined }), ...colors };
  const f = stopped ? DRAINED : own;
  return scheme === 'dark' ? night(f) : f;
}

/** A moment knows its own colours if you changed them. */
export const paintOf = (m: { kit: KitId; status: Status; paint?: Field }): Field => m.paint ?? fieldFor(m.kit, m.status);
