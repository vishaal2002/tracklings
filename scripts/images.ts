/**
 * Draws every character in every mood for the notification and widget. Run: npm run images
 * For characters in your brand colour: npm run images -- '#0A5CFF'
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ART, FACE } from '../src/character/art';
import { characterSvg } from '../src/character/svg';
import { paint } from '../src/core/palette';
import type { KitId, Mood } from '../src/core/types';

const out = 'assets/voltra-android';
mkdirSync(out, { recursive: true });
const brand = process.argv[2];
if (brand && !/^#[0-9a-f]{6}$/i.test(brand)) throw new Error(`Write the colour as #RRGGBB. Got ${brand}`);
const field = brand ? paint(brand) : undefined;
let n = 0;
for (const kit of Object.keys(ART) as KitId[]) {
  for (const mood of Object.keys(FACE) as Mood[]) {
    writeFileSync(`${out}/og_${kit}_${mood}.svg`, characterSvg(kit, mood, mood === 'out' ? 'cancelled' : 'live', mood === 'out' ? undefined : field));
    n++;
  }
}
console.log(`Wrote ${n} images to ${out}`);
