import { fieldFor, mix } from '../core/palette';
import type { Field, KitId, Status } from '../core/types';
import type { Tone } from './art';

export function tonesFor(kit: KitId, status: Status, f: Field = fieldFor(kit, status)): Record<Tone, string> {
  return { base: f.prop, light: mix(f.prop, '#FFFFFF', 0.6), shade: f.shade ?? mix(f.prop, f.soft, 0.42), accent: f.soft, mark: f.face ?? f.ink };
}
