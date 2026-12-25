import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Everyday } from './app/everyday';
import { Chain } from './app/chain';
import { Liquid } from './app/liquid';
import { Faces, FONTS, INK, PAPER, PerchButton, Room, roomFor, Wire } from './app/controls';
import { HINTS, KITS, sample } from './app/samples';
import { usePlay } from './app/play';
import { PLAIN, Studio, type Design } from './app/studio';
import { showSurfaces, stopSurfaces } from './app/surfaces';
import { FIELDS, TracklingsCard, TracklingsDeck, TracklingsDepth, TracklingsTheme, toMoment, type KitId, type Look, type Status } from './src';

type Open = { kit: KitId; name: string; top: number };

function Detail({ open, onBack }: { open: Open; onBack: () => void }) {
  const { kit, name } = open;
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [p, setP] = useState(0.4);
  const [status, setStatus] = useState<Status>('live');
  const { state, on } = usePlay(kit, p, status);
  const [holding, setHolding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [design, setDesign] = useState<Design>(PLAIN);
  const look = useMemo<Look>(() => ({ scheme: design.night ? 'dark' : 'light', colors: design.color ? { field: design.color } : undefined }), [design.night, design.color]);
  const room = useMemo(() => roomFor(look), [look]);
  const live = useRef(false);
  const cardTop = inset.top + 74;

  // The card you tapped travels here. Everything else rises to meet it.
  const enter = useSharedValue(reduced ? 1 : 0), rest = useSharedValue(reduced ? 1 : 0);
  useEffect(() => { enter.set(withSpring(1, { duration: 560, dampingRatio: 0.78 })); rest.set(withTiming(1, { duration: 320 })); }, [enter, rest]);
  const travel = useAnimatedStyle(() => ({ transform: [{ translateY: (open.top - cardTop) * (1 - enter.get()) }] }));
  const appear = useAnimatedStyle(() => ({ opacity: rest.get(), transform: [{ translateY: 26 * (1 - rest.get()) }] }));

  // Once started, the notification and widget follow every change to the card.
  useEffect(() => { if (live.current) void showSurfaces(toMoment(kit, state, undefined, look)); }, [kit, state, look]);
  useEffect(() => () => { if (live.current) void stopSurfaces(); }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);

  const pause = useCallback((on: boolean) => setStatus(on ? 'paused' : 'live'), []);
  const send = useCallback(async () => {
    if (live.current) { live.current = false; await stopSurfaces(); setNote(null); return; }
    const r = await showSurfaces(toMoment(kit, state, undefined, look));
    live.current = r.ok;
    setNote(r.message);
  }, [kit, state, look]);
  const m = toMoment(kit, state);

  return (
    <Room value={room}>
    <StatusBar style={design.night ? 'light' : 'dark'} />
    <Animated.View style={{ flex: 1, backgroundColor: room.paper, transitionProperty: 'backgroundColor', transitionDuration: 420, transitionTimingFunction: 'ease-out' }}>
    <ScrollView scrollEnabled={!holding} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.detail, { paddingTop: inset.top + 8, paddingBottom: inset.bottom + 30 }]}>
      <Animated.View style={[styles.head, appear]}>
        <Text accessibilityRole="header" style={[styles.title, { color: room.ink }]}>{name}</Text>
        <Text accessibilityRole="button" onPress={onBack} style={[styles.back, { color: room.ink }]}>All kits</Text>
      </Animated.View>
      <Animated.View style={[{ zIndex: 2 }, travel]}>
        <TracklingsCard kit={kit} state={state as never} size={design.size} radius={design.radius} colors={look.colors} scheme={look.scheme} {...on} onPause={pause} />
      </Animated.View>
      <Animated.View style={[{ gap: 10 }, appear]}>
        <Text style={[styles.hint, { color: room.quiet }]}>{design.size === 'card' ? HINTS[kit] : design.size === 'row' ? 'For lists, next to your own content.' : 'For a header or tab bar. The line fills up as it goes.'}</Text>
        <Wire kit={kit} mood={m.mood} status={m.status} value={p} width={Math.min(width, 560) - 28} onChange={setP} onHold={setHolding} />
        <Faces kit={kit} status={status} onPick={setStatus} />
        <PerchButton kit={kit} label={note && live.current ? 'Stop tracking' : 'Track outside the app'} happy={live.current} onPress={send} />
        {note ? <Text style={[styles.note, { color: room.quiet }]}>{note}</Text> : null}
        <Studio kit={kit} state={state} design={design} onChange={setDesign} />
      </Animated.View>
    </ScrollView>
    </Animated.View>
    </Room>
  );
}

function Home() {
  const inset = useSafeAreaInsets();
  const [open, setOpen] = useState<Open | null>(null);
  const scroll = useRef(0);
  const [start] = useState(() => new Map(KITS.map(([k], i) => [k, sample(k, 0.3 + ((i * 7) % 5) * 0.11)])));
  const close = useCallback(() => setOpen(null), []);
  const [tab, setTab] = useState<'live' | 'everyday' | 'liquid' | 'chain'>('live');
  // Four words are the whole navigation. The one you're on is the title.
  const header = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.tabs}>
      {([['live', 'Live'], ['everyday', 'Everyday'], ['liquid', 'Liquid'], ['chain', 'Paper']] as const).map(([k, l]) => (
        <Animated.View key={k} layout={LinearTransition.duration(220)}>
          <Text maxFontSizeMultiplier={1.3} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[styles.home, tab !== k && styles.away]}>{l}</Text>
        </Animated.View>
      ))}
    </ScrollView>
  );
  if (tab === 'chain') return <View style={{ flex: 1, paddingTop: inset.top + 10 }}><View style={{ paddingHorizontal: 14 }}>{header}</View><Chain /></View>;
  if (tab !== 'live') return <ScrollView key={tab} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: inset.top + 10 }}><View style={{ paddingHorizontal: 14 }}>{header}</View>{tab === 'liquid' ? <Liquid /> : <Everyday />}</ScrollView>;
  // The list stays built behind an open kit, so coming back is instant.
  return (
    <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={!!open}>
    <TracklingsDeck
      items={KITS} keyOf={(k) => k[0]} top={inset.top} bottom={inset.bottom + 24} initial={scroll.current} onScrollTo={(y) => { scroll.current = y; }}
      header={header}
      placeholder={([kit]) => <View style={{ height: 248, borderRadius: 34, backgroundColor: FIELDS[kit].field }} />}
      render={([kit, name], visible) => <TracklingsCard kit={kit} state={start.get(kit) as never} visible={visible} onPress={(top) => setOpen({ kit, name, top })} />}
    />
    </View>
    {open ? <View style={[StyleSheet.absoluteFill, { backgroundColor: PAPER }]}><Detail open={open} onBack={close} /></View> : null}
    </View>
  );
}

export default function App() {
  const [ready, error] = useFonts({ Gabarito_400Regular, Gabarito_700Bold });
  if (!ready && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: PAPER }}>
      <SafeAreaProvider><TracklingsTheme fonts={FONTS}><TracklingsDepth><StatusBar style="dark" /><Home /></TracklingsDepth></TracklingsTheme></SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingBottom: 12 },
  home: { fontFamily: FONTS.bold, fontSize: 36, lineHeight: 44, letterSpacing: -0.8, color: INK, paddingHorizontal: 6 },
  away: { fontFamily: FONTS.regular, fontSize: 20, lineHeight: 26, letterSpacing: 0, color: '#6F697D', paddingTop: 14, paddingBottom: 5 },
  detail: { paddingHorizontal: 14, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, minHeight: 54 },
  title: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: INK, flexShrink: 1 },
  back: { fontFamily: FONTS.regular, fontSize: 17, color: INK, paddingVertical: 14, paddingLeft: 16, textDecorationLine: 'underline' },
  hint: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 22, color: '#5F5A6B', paddingHorizontal: 6, paddingTop: 2 },
  note: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 21, color: '#5F5A6B', paddingHorizontal: 6 },
});
