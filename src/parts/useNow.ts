import { useEffect, useState } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** Ticks once a second while `active`, lined up with the end time so all surfaces change together. Sleeps off screen. */
export function useNow(timed: boolean, endsAt = 0, visible?: SharedValue<number>): number {
  const [now, setNow] = useState(() => Date.now());
  const [seen, setSeen] = useState(!visible);
  useAnimatedReaction(() => !timed || !visible || visible.get() === 1, (on, was) => { if (timed && on !== was) scheduleOnRN(setSeen, on); });
  const active = timed && seen;
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const drift = (((endsAt - t) % 1000) + 1000) % 1000;
      timer = setTimeout(tick, drift < 30 ? drift + 1000 : drift);
    };
    tick();
    return () => clearTimeout(timer);
  }, [active, endsAt]);
  return now;
}
