import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Field } from '../core/palette';
import type { Moment } from '../core/types';
import { feel } from '../parts/feel';
import { useStage } from '../parts/stage';
import { Burst } from './Burst';
import { Character } from './Character';
import { settle, type Rig } from './rig';

type Props = {
  m: Moment; f: Field; rig: Rig; size: number; w: number;
  /** Where the feet belong: x centre and floor height. */
  x: SharedValue<number>;
  floor: number;
  /** Follows the ground: hills, stairs, a flight path. */
  rise?: (x: number) => number;
  tilt?: (x: number) => number;
  still?: boolean;
  /** Worklet. Extra behaviour when poked. */
  onPoke?: () => void;
  /** Extra turn and offset, for loops and rolls. */
  turn?: SharedValue<number>;
  shiftY?: SharedValue<number>;
  shadow?: boolean;
  /** Turn around the middle, for things that roll or fly. */
  pivot?: 'feet' | 'middle';
};

/** A character you can poke, pick up and throw. Its eyes follow your finger. */
export function Actor({ m, f, rig, size, w, x, floor, rise, tilt, still, onPoke, turn, shiftY, shadow = true, pivot = 'feet' }: Props) {
  const stage = useStage();
  const [party, setParty] = useState(false);
  const was = useRef(m.status);
  const { x: ox, y: oy, vx, vy, held, minX, maxX, wake, hop, reduced } = rig;
  const startX = useSharedValue(0), startY = useSharedValue(0);

  useEffect(() => {
    if (was.current !== m.status) {
      if (m.status === 'done') { feel.done(); hop(1.35); if (!reduced) setParty(true); }
      else if (m.status === 'cancelled' || m.status === 'failed') hop(0.45);
      was.current = m.status;
    }
  }, [m.status, hop, reduced]);

  const poke = useTapGesture({
    enabled: stage.taps, maxDistance: 14,
    onActivate: () => {
      'worklet';
      hop(1);
      if (onPoke) onPoke();
      scheduleOnRN(feel.pickUp);
    },
  });
  const grab = usePanGesture({
    // Hold first, so scrolling a list never picks anything up by accident.
    activateAfterLongPress: 140,
    onActivate: () => {
      'worklet';
      startX.set(ox.get()); startY.set(oy.get());
      minX.set(size * 0.4 - x.get()); maxX.set(w - size * 0.4 - x.get());
      held.set(1);
      scheduleOnRN(wake);
      scheduleOnRN(feel.pickUp);
    },
    onUpdate: (e) => {
      'worklet';
      const side = startX.get() + e.translationX;
      // The ground moves under it on hills and stairs, so cancel that out: it stays on the finger.
      const slope = rise ? rise(x.get() + side) - rise(x.get() + startX.get()) : 0;
      const down = startY.get() + e.translationY - slope;
      const roof = size * 0.62 - floor - (rise ? rise(x.get() + side) : 0);
      // It can't go through the floor or the walls, so it resists instead.
      ox.set(side < minX.get() ? minX.get() + (side - minX.get()) * 0.2 : side > maxX.get() ? maxX.get() + (side - maxX.get()) * 0.2 : side);
      oy.set(down > 0 ? down * 0.18 : down < roof ? roof + (down - roof) * 0.2 : down);
      vx.set(e.velocityX); vy.set(e.velocityY);
    },
    onDeactivate: (e) => {
      'worklet';
      vx.set(Math.max(-1500, Math.min(1500, e.velocityX))); vy.set(Math.max(-1300, Math.min(1300, e.velocityY)));
    },
    onFinalize: () => { 'worklet'; if (held.get() === 1) { held.set(0); if (reduced) settle(rig); } },
  });
  const touch = useCompetingGestures(grab, poke);

  const arm = pivot === 'feet' ? size * 0.42 : 0;
  const move = useAnimatedStyle(() => {
    const at = x.get();
    return { transform: [
      { translateX: at + ox.get() - size / 2 },
      // Squash first, against the floor. Then turn, so a rolling ball still flattens at the bottom.
      { translateY: (rise ? rise(at + ox.get()) : 0) + oy.get() + (shiftY ? shiftY.get() : 0) - size * 0.42 * rig.squash.get() },
      { scaleX: 1 - rig.squash.get() * 0.9 }, { scaleY: 1 + rig.squash.get() },
      { translateY: arm }, { rotate: `${(tilt ? tilt(at + ox.get()) : 0) + rig.angle.get() + (turn ? turn.get() : 0)}deg` }, { translateY: -arm },
    ] };
  });
  const ground = useAnimatedStyle(() => {
    const at = x.get(), up = Math.min(1, Math.max(0, -oy.get() / 90));
    return { opacity: 0.2 * (1 - up * 0.75), transform: [{ translateX: at + ox.get() - size * 0.36 }, { translateY: rise ? rise(at + ox.get()) : 0 }, { rotate: `${tilt ? tilt(at + ox.get()) : 0}deg` }, { scaleX: 1 - up * 0.45 - rig.squash.get() * 0.8 }] };
  });

  const lookX = useDerivedValue(() => {
    if (held.get() === 1) return Math.max(-1, Math.min(1, vx.get() / 500));
    const to = stage.touching.get() ? Math.max(-1, Math.min(1, (stage.touchX.get() - x.get()) / 90)) : stage.leanX.get() * 0.7;
    return withSpring(to, { duration: 260, dampingRatio: 0.9 });
  });
  const lookY = useDerivedValue(() => {
    if (held.get() === 1) return -0.6;
    const to = stage.touching.get() ? Math.max(-1, Math.min(1, (stage.touchY.get() - (floor - size * 0.4)) / 90)) : 0;
    return withTiming(to, { duration: 160 });
  });
  const end = useCallback(() => setParty(false), []);

  return (
    <>
      {shadow && <Animated.View pointerEvents="none" style={[styles.shadow, { top: floor - 4, width: size * 0.72, backgroundColor: f.ink }, ground]} />}
      <GestureDetector gesture={touch} touchAction="pan-y">
        <Animated.View testID="tracklings-character" style={[styles.body, { top: floor - size * 0.92, width: size, height: size }, move]}>
          {party && <Burst colors={[f.prop, f.ink, f.soft]} onEnd={end} />}
          <Character kit={m.kit} mood={m.mood} status={m.status} paint={f} art={stage.art} size={size} still={still} loose={rig.loose} lookX={lookX} lookY={lookY} blinks awake={stage.awake} />
        </Animated.View>
      </GestureDetector>
    </>
  );
}

const styles = StyleSheet.create({
  body: { position: 'absolute', left: 0 },
  shadow: { position: 'absolute', left: 0, height: 8, borderRadius: 8 },
});
