import { memo, useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type TextStyle } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

const NUMBERS = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';

const Wheel = memo(function Wheel({ n, h, w, order, style }: { n: number; h: number; w: number; order: number; style: TextStyle }) {
  const y = useSharedValue(-n * h);
  const speed = useSharedValue(0);
  useEffect(() => {
    // Ones first, then tens: the order a real counter carries.
    y.set(withDelay(order * 40, withSpring(-n * h, { duration: 340, dampingRatio: 0.7 })));
  }, [n, h, order, y]);
  useAnimatedReaction(() => y.get(), (now, was) => { speed.set(was == null ? 0 : Math.min(1, Math.abs(now - was) / (h * 0.55))); });
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  // Digits smear along the direction they travel, like film.
  const smear = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + speed.get() * 0.22 }, { scaleX: 1 - speed.get() * 0.12 }] }));
  return (
    <Animated.View style={[{ height: h, width: w, overflow: 'hidden' }, smear]}>
      <Animated.View style={roll}>
        <Text allowFontScaling={false} style={[style, { height: h * 10, lineHeight: h, width: w, textAlign: 'center' }]}>{NUMBERS}</Text>
      </Animated.View>
    </Animated.View>
  );
});

/** Digits roll, everything else stands still. Grows with the phone's text size, up to 1.3x. */
export function Digits({ value, size, color, fontFamily }: { value: string; size: number; color: string; fontFamily?: string }) {
  const { fontScale } = useWindowDimensions();
  const s = Math.round(size * Math.min(1.3, Math.max(1, fontScale)));
  const h = Math.round(s * 1.16);
  const style: TextStyle = { fontSize: s, color, fontFamily, includeFontPadding: false, ...(fontFamily ? null : { fontWeight: '700' }) };
  const chars = value.split('');
  return (
    <View style={styles.row}>
      {chars.map((ch, i) => {
        const order = chars.length - 1 - i;
        return ch >= '0' && ch <= '9'
          ? <Wheel key={`d${order}`} n={Number(ch)} h={h} w={Math.round(s * 0.55)} order={order} style={style} />
          : <Text key={`c${order}`} allowFontScaling={false} style={[style, { lineHeight: h }]}>{ch}</Text>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
