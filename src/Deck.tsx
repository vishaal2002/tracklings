import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ScrollingContext } from './parts/stage';

/** How many screens of cards stay built on each side. */
const KEEP = 7;
/** Time between two cards being built ahead, in ms. */
const PACE = 70;

/** Points per scroll event. Above this the list is too fast to read, so nothing is built. */
const FAST = 9;

/** Cards waiting to be built, true if they're already in view, and whether the list is moving fast. */
type Builds = { waiting: Map<() => void, boolean>; fast: boolean };

/**
 * A stack of cards. Each one parks at the top and sinks back as the next slides
 * over it. Only transforms move. Painting a new card is what makes a scroll
 * stutter, so cards are built ahead, one at a time, never during a fling.
 */
export function TracklingsDeck<T>({ items, keyOf, render, header, gap = 12, top = 0, bottom = 24, initial = 0, onScrollTo, placeholder }: {
  items: T[]; keyOf: (item: T) => string;
  render: (item: T, visible: SharedValue<number>) => ReactElement;
  header?: ReactNode; gap?: number;
  /** Where cards park, usually the safe area inset. */
  top?: number; bottom?: number;
  initial?: number; onScrollTo?: (y: number) => void;
  /** Something plain to show if a fling reaches a card before it's ready, such as a view in the card's colour. */
  placeholder?: (item: T) => ReactElement;
}) {
  const y = useSharedValue(initial), scrolling = useSharedValue(0), fast = useSharedValue(false);
  const { height } = useWindowDimensions();
  const builds = useRef<Builds>({ waiting: new Map(), fast: false });
  const setFast = useCallback((on: boolean) => { builds.current.fast = on; }, []);
  const rest = useCallback((at: number) => { onScrollTo?.(at); }, [onScrollTo]);
  useEffect(() => {
    const timer = setInterval(() => {
      const { waiting, fast: hurry } = builds.current;
      if (hurry || waiting.size === 0) return;
      const all = [...waiting], next = (all.find(([, seen]) => seen) ?? all[0])?.[0];
      if (next) { waiting.delete(next); next(); }
    }, PACE);
    return () => clearInterval(timer);
  }, []);
  const hurry = (on: boolean) => { 'worklet'; if (on !== fast.get()) { fast.set(on); scheduleOnRN(setFast, on); } };
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      hurry(Math.abs(e.contentOffset.y - y.get()) > FAST);
      y.set(e.contentOffset.y);
    },
    onBeginDrag: () => { scrolling.set(1); },
    onMomentumBegin: () => { scrolling.set(1); },
    onEndDrag: (e) => { scrolling.set(0); scheduleOnRN(rest, e.contentOffset.y); },
    onMomentumEnd: (e) => { scrolling.set(0); hurry(false); scheduleOnRN(rest, e.contentOffset.y); },
  });
  return (
    <ScrollingContext.Provider value={scrolling}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentOffset={{ x: 0, y: initial }} contentContainerStyle={[styles.list, { paddingTop: top + 12, paddingBottom: bottom, gap }]} showsVerticalScrollIndicator={false}>
        {header}
        {items.map((item) => <Slot key={keyOf(item)} y={y} top={top + 8} screen={height} builds={builds} render={(v) => render(item, v)} placeholder={placeholder?.(item)} />)}
      </Animated.ScrollView>
    </ScrollingContext.Provider>
  );
}

function Slot({ y, top, screen, builds, render, placeholder }: { y: SharedValue<number>; top: number; screen: number; builds: RefObject<Builds>; render: (visible: SharedValue<number>) => ReactElement; placeholder?: ReactElement }) {
  const reduced = useReducedMotion();
  const home = useSharedValue(-1), tall = useSharedValue(256);
  const visible = useSharedValue(0);
  const [built, setBuilt] = useState(false);
  const build = useCallback(() => setBuilt(true), []);
  // 2: about to be seen, so build it now unless the list is racing. 1: close, so build it in turn. 0: far away, let it go.
  const reach = useCallback((how: number) => {
    const { waiting, fast } = builds.current;
    waiting.delete(build);
    if (how === 0) setBuilt(false);
    else if (how === 2 && !fast) build();
    else waiting.set(build, how === 2);
  }, [build, builds]);
  useEffect(() => { const { waiting } = builds.current; return () => { waiting.delete(build); }; }, [build, builds]);
  const layout = useCallback((e: LayoutChangeEvent) => { home.set(e.nativeEvent.layout.y); tall.set(e.nativeEvent.layout.height); }, [home, tall]);
  useAnimatedReaction(
    () => {
      if (home.get() < 0) return -1;
      const from = home.get() - y.get();
      visible.set(from < screen && from > -tall.get() * 1.1 ? 1 : 0);
      return from < screen * 1.2 && from > -tall.get() * 1.5 ? 2 : Math.abs(from) < screen * KEEP ? 1 : 0;
    },
    (now, was) => { if (now !== was && now >= 0) scheduleOnRN(reach, now); },
  );
  const park = useAnimatedStyle(() => {
    if (reduced || home.get() < 0) return {};
    const past = Math.max(0, y.get() + top - home.get()), k = Math.min(1, past / tall.get());
    return {
      opacity: interpolate(k, [0, 0.7, 1], [1, 1, 0]),
      transform: [{ perspective: 1000 }, { translateY: Math.min(past, tall.get()) * 0.9 }, { scale: 1 - k * 0.12 }, { rotateX: `${k * -14}deg` }],
    };
  });
  return <Animated.View onLayout={layout} style={[{ minHeight: built ? undefined : 248, transformOrigin: '50% 0%' }, park]}>{built ? render(visible) : placeholder ?? <View />}</Animated.View>;
}

const styles = StyleSheet.create({ list: { paddingHorizontal: 14 } });
