import { AndroidOngoingNotification } from '@use-voltra/android';
import { TIMED } from '../src/core/moment';
import { paintOf } from '../src/core/palette';
import type { Moment } from '../src/core/types';

/** Drawn at build time by `npm run images`. */
export const imageFor = (m: Moment) => ({ assetName: `og_${m.kit}_${m.mood}` });

/** Android keeps its own layout for live notifications, so we fill the slots it gives us. */
export function MomentNotification({ m }: { m: Moment }) {
  const f = paintOf(m);
  const n = (m.stops ?? 1) - 1;
  const counting = TIMED.has(m.kit) && m.status !== 'done' && m.endsAt != null && m.endsAt > Date.now();
  // Segments must add up to `max`, so split 1000 without losing the remainder.
  const cut = (i: number) => Math.round((1000 * i) / Math.max(1, n));
  const text = !counting && m.value ? `${m.value}${m.unit === '%' ? '%' : m.unit ? ` ${m.unit}` : ''}, ${lower(m.detail)}` : m.detail;
  return (
    <AndroidOngoingNotification.Progress
      title={m.headline}
      text={text}
      value={Math.round(m.progress * 1000)}
      max={1000}
      shortCriticalText={counting ? undefined : m.chip}
      when={counting ? m.endsAt : undefined}
      chronometer={counting ? 'countDown' : undefined}
      largeIcon={imageFor(m)}
      segments={n > 1 ? Array.from({ length: n }, (_, i) => ({ length: cut(i + 1) - cut(i), color: f.soft })) : [{ length: 1000, color: f.soft }]}
      progressTrackerIcon={imageFor(m)}
    />
  );
}

/** "Your rider has the food" follows a comma, but "TN 38" and "CJB to BLR" keep their capitals. */
const lower = (s: string) => (/^[A-Z][a-z’]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
