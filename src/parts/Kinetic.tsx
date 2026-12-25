import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

function Letter({ ch, i, still, t, style }: { ch: string; i: number; still: boolean; t: SharedValue<number>; style: StyleProp<TextStyle> }) {
  const spring = useAnimatedStyle(() => {
    if (still) return { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }, { scaleY: 1 }] };
    // Every letter reads the same clock, a little later than the one before.
    const s = Math.max(0, t.get() - Math.pow(i, 0.8) * 0.02);
    const swing = Math.exp(-9 * s) * Math.cos(15 * s);
    return { opacity: Math.min(1, s * 14), transform: [{ translateY: 24 * swing }, { rotate: `${(i % 2 ? 9 : -9) * swing}deg` }, { scaleY: 1 + 0.35 * swing }] };
  });
  return <Animated.Text maxFontSizeMultiplier={1.6} style={[style, spring]}>{ch}</Animated.Text>;
}

/** A line of text whose letters spring in when the words change. Still on first render. */
export const Kinetic = memo(function Kinetic({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(2);
  const [shown, setShown] = useState(text);
  const [old, setOld] = useState<string | null>(null);
  // "Kilometre 2" to "Kilometre 3" should move one character, not eleven.
  const [same, setSame] = useState(0);
  // Letters are separate views only while they move. At rest the line is one text.
  const [moving, setMoving] = useState(false);
  if (shown !== text) {
    let k = 0;
    while (k < text.length && text[k] === shown[k]) k++;
    setSame(k > 2 ? k : 0);
    setOld(k > 2 ? null : shown);
    setShown(text);
    setMoving(true);
  }
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    t.set(0);
    t.set(withTiming(1.4, { duration: 1400, easing: Easing.linear }));
    const gone = setTimeout(() => setOld(null), 180), done = setTimeout(() => setMoving(false), 1450);
    return () => { clearTimeout(gone); clearTimeout(done); };
  }, [text, t]);

  const leave = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - t.get() * 13), transform: [{ translateY: -90 * t.get() }] }));
  if (reduced || !moving) return <Text maxFontSizeMultiplier={1.6} style={style}>{text}</Text>;
  let n = 0;
  return (
    <View>
      <View style={styles.line}>
        {text.split(' ').map((word, w, all) => (
          <View key={`${w}-${word}`} style={styles.word}>
            {[...word, ...(w < all.length - 1 ? ['\u00A0'] : [])].map((ch, i) => <Letter key={i} ch={ch} still={n < same} i={Math.max(0, n++ - same)} t={t} style={style} />)}
          </View>
        ))}
      </View>
      {old ? <Animated.Text maxFontSizeMultiplier={1.6} numberOfLines={2} style={[style, styles.old, leave]}>{old}</Animated.Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap' },
  word: { flexDirection: 'row' },
  old: { position: 'absolute', left: 0, right: 0, top: 0 },
});
