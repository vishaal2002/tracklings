import type { Field, KitId, Mood, Status } from '../core/types';
import { ART, FACE, type Art } from './art';
import { tonesFor } from './tones';

/** The same drawing as an SVG string, for the notification and widget images. */
export function characterSvg(kit: KitId, mood: Mood, status: Status = 'live', paint?: Field, art: Art = ART[kit]): string {
  const { shapes, face } = art;
  const t = tonesFor(kit, status, paint);
  const body = shapes.map((s) => `<path d="${s.d}" fill="${t[s.tone]}"/>`).join('');
  const marks = FACE[mood].map((m) =>
    m.kind === 'line'
      ? `<path d="${m.d}" fill="none" stroke="${t.mark}" stroke-width="3.4" stroke-linecap="round"/>`
      : `<path d="${m.d}" fill="${m.kind === 'glint' ? '#FFFFFF' : t.mark}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">${body}<g transform="translate(${face.x} ${face.y}) scale(${face.s})">${marks}</g></svg>`;
}
