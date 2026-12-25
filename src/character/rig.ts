import { useCallback, useMemo } from 'react';
import { cancelAnimation, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../parts/feel';

/** How heavy and springy each object is. */
export type Feel = { gravity?: number; bounce?: number; float?: boolean; rollRadius?: number; hop?: number };

export type Rig = {
  /** Offset from where the character should be standing. */
  x: SharedValue<number>; y: SharedValue<number>; vx: SharedValue<number>; vy: SharedValue<number>;
  /** Squash (negative) and stretch (positive). */
  squash: SharedValue<number>;
  /** Loose parts, lagging behind the body, in points. */
  loose: SharedValue<number>;
  /** The jolt the floor passes on to everything else. */
  thud: SharedValue<number>;
  angle: SharedValue<number>;
  held: SharedValue<number>;
  /** How far it can be thrown before it hits the card's edge. */
  minX: SharedValue<number>; maxX: SharedValue<number>;
  wake: () => void;
  /** Call from a worklet. Jumps, or drifts if it floats. */
  hop: (power?: number) => void;
  reduced: boolean;
};

const clamp = (v: number, lo: number, hi: number) => { 'worklet'; return Math.min(hi, Math.max(lo, v)); };

/**
 * A tiny physics body for one character. Everything is in points and seconds and
 * runs on the UI thread. The loop stops itself once nothing is moving.
 */
export function useRig({ gravity = 2700, bounce = 0.42, float = false, rollRadius = 0, hop: hopPower = 520 }: Feel = {}): Rig {
  const reduced = useReducedMotion();
  const x = useSharedValue(0), y = useSharedValue(0), vx = useSharedValue(0), vy = useSharedValue(0);
  const squash = useSharedValue(0), vs = useSharedValue(0);
  const loose = useSharedValue(0), vl = useSharedValue(0);
  const thud = useSharedValue(0), vt = useSharedValue(0);
  const angle = useSharedValue(0), held = useSharedValue(0);
  const minX = useSharedValue(-400), maxX = useSharedValue(400);
  const still = useSharedValue(0);

  // `loop` is created below, so reach it through a stable holder.
  const holder = useMemo<{ set: (on: boolean) => void }>(() => ({ set: () => {} }), []);
  const setLoop = useCallback((on: boolean) => holder.set(on), [holder]);

  const step = useCallback((frame: FrameInfo) => {
    'worklet';
    // Two half steps keep stiff springs stable on 60 Hz screens.
    const dt = Math.min(0.034, (frame.timeSincePreviousFrame ?? 16) / 1000) / 2;
    let px = x.get(), py = y.get(), dx = vx.get(), dy = vy.get();
    let q = squash.get(), dq = vs.get(), l = loose.get(), dl = vl.get(), t = thud.get(), dtv = vt.get();
    const inHand = held.get() === 1;
    let hit = 0;
    for (let i = 0; i < 2; i++) {
      if (!inHand) {
        const before = dy;
        if (float) {
          dy += (-130 * py - 9 * dy) * dt;
        } else {
          dy += gravity * dt;
        }
        py += dy * dt;
        if (!float && py >= 0) {
          py = 0;
          if (dy > 70) {
            hit = Math.max(hit, dy);
            dq -= dy * 0.0125;
            dtv += dy * 0.42;
            dl += dy * 0.55;
          }
          dy = dy > 110 ? -dy * bounce : 0;
        }
        const airborne = !float && py < -1;
        dx += (-(airborne ? 26 : 95) * px - (airborne ? 1.4 : 11) * dx) * dt;
        px += dx * dt;
        if (px < minX.get()) { px = minX.get(); if (dx < -60) { hit = Math.max(hit, -dx * 0.6); dq -= 1.6; } dx = Math.abs(dx) * 0.55; }
        if (px > maxX.get()) { px = maxX.get(); if (dx > 60) { hit = Math.max(hit, dx * 0.6); dq -= 1.6; } dx = -Math.abs(dx) * 0.55; }
        dl += (before - dy) * 0.02;
      }
      // In the air the body stretches along its path. On the ground it wants to be round again.
      const want = clamp(Math.abs(dy) / 7000, 0, 0.13) + (inHand ? 0.05 : 0);
      dq += (-430 * (q - want) - 17 * dq) * dt; q = clamp(q + dq * dt, -0.34, 0.3);
      dl += (-340 * l - 10 * dl) * dt; l = clamp(l + dl * dt, -16, 9);
      dtv += (-520 * t - 17 * dtv) * dt; t += dtv * dt;
    }
    const lean = rollRadius > 0 ? (px / rollRadius) * 57.3 : clamp(dx * 0.022, -24, 24);
    angle.set(rollRadius > 0 ? lean : angle.get() + (lean - angle.get()) * 0.25);
    x.set(px); y.set(py); vx.set(inHand ? dx * 0.86 : dx); vy.set(inHand ? dy * 0.86 : dy);
    squash.set(q); vs.set(dq); loose.set(l); vl.set(dl); thud.set(t); vt.set(dtv);

    if (hit > 240) scheduleOnRN(feel.land, hit > 900);
    const quiet = !inHand && Math.abs(px) + Math.abs(py) < 0.4 && Math.abs(dx) + Math.abs(dy) < 14 + (float ? 0 : gravity * 0.017)
      && Math.abs(q) < 0.004 && Math.abs(l) < 0.15 && Math.abs(t) < 0.15 && Math.abs(angle.get()) < 0.4;
    still.set(quiet ? still.get() + 1 : 0);
    if (still.get() > 8) {
      still.set(0);
      x.set(0); y.set(0); vx.set(0); vy.set(0); squash.set(0); vs.set(0); loose.set(0); vl.set(0); thud.set(0); vt.set(0); angle.set(0);
      scheduleOnRN(setLoop, false);
    }
  }, [angle, bounce, float, gravity, held, loose, maxX, minX, rollRadius, setLoop, squash, still, thud, vl, vs, vt, vx, vy, x, y]);

  const loop = useFrameCallback(step, false);
  holder.set = (on) => { if (!reduced && loop.isActive !== on) loop.setActive(on); };
  const wake = useCallback(() => holder.set(true), [holder]);

  const hop = useCallback((power = 1) => {
    'worklet';
    if (reduced) return;
    // Jump as high as asked, but never out of the card.
    vy.set(float ? -hopPower * power : -Math.min(hopPower * power, Math.sqrt(2 * gravity * 40)));
    vs.set(vs.get() + 2.2 * power);
    vl.set(vl.get() - 60 * power);
    scheduleOnRN(wake);
  }, [float, gravity, hopPower, reduced, vl, vs, vy, wake]);

  return useMemo(() => ({ x, y, vx, vy, squash, loose, thud, angle, held, minX, maxX, wake, hop, reduced }),
    [x, y, vx, vy, squash, loose, thud, angle, held, minX, maxX, wake, hop, reduced]);
}

/** Without physics, a released character simply returns. */
export function settle(rig: Rig) {
  'worklet';
  cancelAnimation(rig.x); cancelAnimation(rig.y);
  rig.x.set(withTiming(0, { duration: 200 })); rig.y.set(withTiming(0, { duration: 200 }));
}
