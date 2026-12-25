import type { KitId, Mood } from '../core/types';

/**
 * One family, 21 objects, drawn on a 100 x 100 grid with the feet at y = 92.
 * Light comes from the top left. Tones: base, light, shade, accent (the card's
 * softer colour) and mark (the ink used for faces and hardware).
 * Plain data, so the app, the notification and the widget all use the same drawing.
 */
export type Tone = 'base' | 'light' | 'shade' | 'accent' | 'mark';
export type Shape = { d: string; tone: Tone };
export type Art = {
  shapes: Shape[];
  face: { x: number; y: number; s: number };
  /** The first N shapes sit loosely behind the body: noodles, a lid, a handle. They lag when it moves. */
  behind?: number;
  /** Loose shapes on top of the body, by index: box flaps, laces. */
  onTop?: number[];
};

const c = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const e = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const r = (x: number, y: number, w: number, h: number, q: number) =>
  `M${x + q} ${y}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${h - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${-(w - 2 * q)}a${q} ${q} 0 0 1 ${-q} ${-q}v${-(h - 2 * q)}a${q} ${q} 0 0 1 ${q} ${-q}Z`;
const S = (tone: Tone, d: string): Shape => ({ tone, d });

/** Dots around a rim, so you can see a coin turn. */
const rim = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return c(+(50 + Math.cos(a) * 37.5).toFixed(2), +(50 + Math.sin(a) * 37.5).toFixed(2), 2.2); }).join('');

export const ART: Record<KitId, Art> = {
  food: {
    shapes: [
      S('mark', 'M70 4L75 6L62 42L56 40Z'), S('mark', 'M82 9L86 12L69 43L64 41Z'),
      S('accent', 'M14 46Q16 28 32 32Q42 18 56 29Q74 22 86 46Z'),
      S('light', 'M22 42Q28 32 36 39Q46 28 54 38Q62 31 70 41L70 46H22Z'),
      S('base', 'M8 50H92C92 74 76 88 64 89V92H36V89C24 88 8 74 8 50Z'),
      S('shade', 'M92 50C92 74 76 88 64 89V92H54V89C70 86 80 70 81 50Z'),
      S('light', r(3, 43, 94, 11, 5.5)),
    ],
    behind: 4,
    face: { x: 48, y: 67, s: 1 },
  },
  parcel: {
    shapes: [
      S('base', r(11, 32, 78, 60, 7)), S('shade', 'M76 32H82a7 7 0 0 1 7 7V85a7 7 0 0 1-7 7H76Z'),
      S('light', 'M11 40L21 22Q22 20 25 20H75Q78 20 79 22L89 40Z'),
      S('accent', 'M44 20H57L59 40V53L51 48L43 53V40Z'),
    ],
    onTop: [2, 3],
    face: { x: 47, y: 68, s: 1 },
  },
  ride: {
    shapes: [
      S('mark', r(38, 10, 24, 13, 4)), S('light', 'M20 50L29 27Q31 21 38 21H62Q69 21 71 27L80 50Z'),
      S('mark', 'M29 46L35 30Q36 27 39 27H61Q64 27 65 30L71 46Z'),
      S('mark', r(13, 74, 18, 18, 5)), S('mark', r(69, 74, 18, 18, 5)),
      S('base', r(6, 43, 88, 41, 14)), S('shade', 'M6 72H94A14 12 0 0 1 80 84H20A14 12 0 0 1 6 72Z'),
      S('accent', c(17, 58, 6)), S('accent', c(83, 58, 6)),
    ],
    behind: 1,
    face: { x: 50, y: 60, s: 0.95 },
  },
  flight: {
    shapes: [
      S('shade', 'M12 56L4 24Q3 20 8 20H16Q19 20 21 23L36 46Z'),
      S('base', 'M6 56Q8 40 28 40H66Q92 41 97 59Q93 76 66 76H34Q10 76 6 56Z'),
      S('shade', 'M8 64Q14 76 34 76H66Q86 76 94 67Q78 70 62 70H30Q16 70 8 64Z'),
      S('accent', 'M38 62H60L40 90Q38 92 35 92H28Q24 92 26 88Z'),
      S('accent', c(26, 53, 3.6)), S('accent', c(38, 53, 3.6)),
    ],
    face: { x: 72, y: 56, s: 0.8 },
  },
  service: {
    shapes: [
      S('mark', 'M30 40V28Q30 17 41 17H59Q70 17 70 28V40H61V29Q61 26 58 26H42Q39 26 39 29V40Z'),
      S('base', r(8, 38, 84, 54, 9)), S('shade', 'M80 38H83a9 9 0 0 1 9 9V83a9 9 0 0 1-9 9H80Z'),
      S('accent', 'M17 38H83a9 9 0 0 1 9 9V53H8V47a9 9 0 0 1 9-9Z'),
      S('mark', r(21, 47, 11, 11, 3)), S('mark', r(68, 47, 11, 11, 3)),
    ],
    behind: 1,
    face: { x: 49, y: 73, s: 0.95 },
  },
  workout: {
    shapes: [
      S('mark', 'M25 44Q15 10 50 10Q85 10 75 44L63 38Q69 22 50 22Q31 22 37 38Z'),
      S('base', 'M50 30C74 30 86 46 86 62C86 78 77 88 68 92H32C23 88 14 78 14 62C14 46 26 30 50 30Z'),
      S('shade', 'M72 37C82 43 86 53 86 62C86 78 77 88 68 92H54C72 84 80 60 72 37Z'),
      S('light', e(31, 45, 7, 4.5)),
    ],
    face: { x: 48, y: 63, s: 1.05 },
  },
  parking: {
    shapes: [
      S('accent', r(43, 62, 14, 28, 2)), S('mark', r(28, 85, 44, 7, 3.5)),
      S('base', 'M14 42A36 34 0 0 1 86 42V60Q86 70 76 70H24Q14 70 14 60Z'),
      S('shade', 'M74 16Q86 25 86 42V60Q86 70 76 70H62Q80 60 74 16Z'),
      S('mark', r(40, 13, 20, 6, 3)),
    ],
    face: { x: 48, y: 45, s: 1.05 },
  },
  cooking: {
    shapes: [
      S('mark', c(50, 24, 7)), S('light', 'M11 45Q13 28 50 28Q87 28 89 45V52H11Z'),
      S('mark', r(1, 52, 16, 12, 5)), S('mark', r(83, 52, 16, 12, 5)),
      S('base', 'M10 45H90V78Q90 92 76 92H24Q10 92 10 78Z'),
      S('shade', 'M78 45H90V78Q90 92 76 92H62Q78 88 78 45Z'), S('accent', r(8, 42, 84, 7, 3.5)),
    ],
    behind: 2,
    face: { x: 47, y: 68, s: 1.05 },
  },
  focus: {
    shapes: [
      S('mark', r(48, 24, 4, 12, 2)),
      S('base', 'M26 42Q26 33 35 34Q44 38 52 34Q74 30 74 42V92H26Z'),
      S('shade', 'M64 33Q74 33 74 42V92H61Q67 70 64 33Z'),
      S('light', 'M29 40Q31 36 36 37Q36 41 34 43Q30 45 29 40Z'),
    ],
    face: { x: 50, y: 54, s: 0.95 },
  },
  rental: {
    shapes: [
      S('mark', c(50, 50, 42)), S('accent', c(50, 50, 35)), S('base', c(50, 50, 24)),
      S('shade', 'M66 32A24 24 0 0 1 50 74Q66 62 66 32Z'),
    ],
    face: { x: 49, y: 49, s: 0.82 },
  },
  charging: {
    shapes: [
      S('mark', r(37, 8, 26, 12, 4)), S('base', r(16, 16, 68, 76, 15)),
      S('shade', 'M16 60Q34 52 50 60T84 60V77a15 15 0 0 1-15 15H31a15 15 0 0 1-15-15Z'),
      S('light', r(23, 24, 7, 24, 3.5)),
    ],
    behind: 1,
    face: { x: 50, y: 50, s: 1 },
  },
  queue: {
    shapes: [
      S('base', 'M20 8H80Q86 8 86 14V36A7 7 0 0 0 86 50V90L77 84L68 91L59 84L50 91L41 84L32 91L23 84L14 90V50A7 7 0 0 0 14 36V14Q14 8 20 8Z'),
      S('shade', 'M74 8H80Q86 8 86 14V36A7 7 0 0 0 86 50V90L77 84L70 89Q78 60 74 8Z'),
      S('accent', r(26, 18, 38, 7, 3.5)),
    ],
    face: { x: 48, y: 54, s: 1.1 },
  },
  match: {
    shapes: [
      S('base', c(50, 50, 42)),
      S('mark', 'M50 8L62 17L57 29H43L38 17Z'), S('mark', 'M91 42L80 38L72 48L78 60L90 60Q93 51 91 42Z'),
      S('mark', 'M9 42L20 38L28 48L22 60L10 60Q7 51 9 42Z'),
      S('mark', 'M30 87L33 77H45L49 88L48 92Q38 91 30 87Z'), S('mark', 'M70 87L67 77H57L52 88L52 92Q62 91 70 87Z'),
    ],
    face: { x: 50, y: 53, s: 0.95 },
  },
  run: {
    shapes: [
      S('accent', 'M12 32Q5 30 7 40L9 56L18 40Z'),
      S('base', 'M10 78V38Q10 30 18 31Q26 38 38 36Q42 33 45 37Q50 52 68 57L86 62Q96 66 96 78Z'),
      S('shade', 'M76 59L86 62Q96 66 96 78H62Q78 74 76 59Z'),
      S('mark', 'M46 39L56 35L59 39L49 44Z'), S('mark', 'M52 47L61 42L65 46L56 51Z'),
      S('light', 'M6 76H98Q99 92 84 92H18Q6 92 6 76Z'), S('mark', r(12, 86, 78, 6, 3)),
    ],
    onTop: [3, 4],
    face: { x: 33, y: 59, s: 0.85 },
  },
  upload: {
    shapes: [
      S('base', 'M24 8H60L84 32V84Q84 92 76 92H24Q16 92 16 84V16Q16 8 24 8Z'),
      S('shade', 'M72 44L84 40V84Q84 92 76 92H60Q74 80 72 44Z'),
      S('accent', 'M60 8L84 32H67Q60 32 60 25Z'), S('accent', r(26, 20, 22, 6, 3)),
    ],
    face: { x: 48, y: 59, s: 1.05 },
  },
  transfer: {
    shapes: [
      S('shade', c(50, 50, 42)), S('light', rim), S('base', c(50, 50, 32)),
      S('light', 'M25 42A27 27 0 0 1 44 24L45.5 29A22 22 0 0 0 30 44Z'),
    ],
    face: { x: 50, y: 53, s: 0.98 },
  },
  transit: {
    shapes: [
      S('mark', r(17, 78, 17, 14, 5)), S('mark', r(66, 78, 17, 14, 5)),
      S('mark', r(1, 34, 9, 19, 4.5)), S('mark', r(90, 34, 9, 19, 4.5)),
      S('base', r(8, 8, 84, 78, 15)), S('shade', 'M8 72H92A15 14 0 0 1 77 86H23A15 14 0 0 1 8 72Z'),
      S('mark', r(16, 25, 68, 25, 7)), S('light', 'M23 25H41L31 50H23a7 7 0 0 1-7-7V32a7 7 0 0 1 7-7Z'),
      S('mark', r(30, 13, 40, 8, 4)), S('light', c(19, 66, 5)), S('light', c(81, 66, 5)),
    ],
    face: { x: 50, y: 66, s: 0.92 },
  },
  event: {
    shapes: [
      S('base', r(11, 18, 78, 74, 11)), S('shade', 'M78 40H89V81a11 11 0 0 1-11 11H58Q80 82 78 40Z'),
      S('accent', 'M22 18H78a11 11 0 0 1 11 11V40H11V29a11 11 0 0 1 11-11Z'),
      S('mark', r(28, 8, 8, 20, 4)), S('mark', r(64, 8, 8, 20, 4)),
    ],
    onTop: [3, 4],
    face: { x: 48, y: 66, s: 1.08 },
  },
  medicine: {
    shapes: [
      S('base', r(20, 6, 60, 86, 30)), S('accent', 'M20 40V36a30 30 0 0 1 60 0V40Z'),
      S('shade', 'M68 40H80V62A30 30 0 0 1 50 92Q70 82 68 40Z'), S('light', r(29, 18, 7, 16, 3.5)),
    ],
    face: { x: 48, y: 61, s: 0.95 },
  },
  water: {
    shapes: [
      S('base', r(11, 18, 78, 74, 17)), S('light', 'M28 18H72a17 17 0 0 1 16.5 13L77 38H23L11.5 31A17 17 0 0 1 28 18Z'),
      S('shade', 'M77 38L88.5 31Q89 33 89 35V75a17 17 0 0 1-17 17H56Q77 84 77 38Z'),
      S('light', c(70, 82, 3)), S('light', c(62, 86, 1.8)),
    ],
    face: { x: 46, y: 62, s: 1.05 },
  },
  savings: {
    shapes: [
      S('shade', 'M16 42Q6 22 17 17Q32 14 45 30Z'), S('shade', 'M84 42Q94 22 83 17Q68 14 55 30Z'),
      S('shade', r(23, 78, 16, 14, 5)), S('shade', r(61, 78, 16, 14, 5)),
      S('base', e(50, 55, 43, 32)), S('mark', r(38, 28, 24, 5, 2.5)),
      S('shade', e(50, 61, 14.5, 11.5)), S('mark', c(45, 56.5, 1.9)), S('mark', c(55, 56.5, 1.9)),
    ],
    behind: 2,
    face: { x: 50, y: 56, s: 1.3 },
  },
};

export type FaceMark = { d: string; kind: 'fill' | 'line' | 'glint' };

/** Two eyes, two glints, one mouth, set wide and low. Centred on 0,0 and scaled by the art. */
export const FACE: Record<Mood, FaceMark[]> = {
  calm: [
    { kind: 'fill', d: c(-13, -4, 4.6) }, { kind: 'fill', d: c(13, -4, 4.6) },
    { kind: 'glint', d: c(-14.4, -5.6, 1.5) }, { kind: 'glint', d: c(11.6, -5.6, 1.5) },
    { kind: 'line', d: 'M-5 5Q0 9 5 5' },
  ],
  busy: [
    { kind: 'fill', d: e(-11, -4, 4.6, 5) }, { kind: 'fill', d: e(15, -4, 4.6, 5) },
    { kind: 'glint', d: c(-9.4, -5.6, 1.6) }, { kind: 'glint', d: c(16.6, -5.6, 1.6) },
    { kind: 'line', d: 'M-2 6Q3 9 8 4' },
  ],
  alert: [
    { kind: 'fill', d: e(-13, -5, 5.6, 6.6) }, { kind: 'fill', d: e(13, -5, 5.6, 6.6) },
    { kind: 'glint', d: c(-14.6, -7.6, 2) }, { kind: 'glint', d: c(11.4, -7.6, 2) },
    { kind: 'fill', d: e(0, 7.5, 3.4, 4) },
  ],
  happy: [
    { kind: 'line', d: 'M-19 -2Q-13.5 -10 -8 -2' }, { kind: 'line', d: 'M8 -2Q13.5 -10 19 -2' },
    { kind: 'fill', d: 'M-8 3H8Q8 13 0 13T-8 3Z' },
  ],
  worried: [
    { kind: 'fill', d: c(-13, -2, 4.4) }, { kind: 'fill', d: c(13, -2, 4.4) },
    { kind: 'glint', d: c(-14, -4, 1.5) }, { kind: 'glint', d: c(12, -4, 1.5) },
    { kind: 'line', d: 'M-19 -9L-10 -12' }, { kind: 'line', d: 'M19 -9L10 -12' },
    { kind: 'line', d: 'M-6 9Q-3 5 0 8T6 8' },
  ],
  out: [
    { kind: 'line', d: 'M-18 -3H-8' }, { kind: 'line', d: 'M8 -3H18' },
    { kind: 'line', d: 'M-5 9Q0 5 5 9' },
  ],
};
