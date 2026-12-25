import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { EverydayFonts, PaperChain, type PaperShape } from '../src';
import { T } from '../src/everyday/base';
import { FONTS } from './controls';

const YEAR = [{ id: 'runs', title: 'morning runs', count: 12 }, { id: 'books', title: 'books finished', count: 5 }, { id: 'dinners', title: 'dinners at home', count: 18 }, { id: 'cities', title: 'new cities', count: 3 }, { id: 'films', title: 'films on Sunday', count: 9 }];

export function Chain({ start }: { start?: Record<string, PaperShape> }) {
  const [cuts, set] = useState<Record<string, PaperShape>>(start ?? {}), [picture, show] = useState('');
  const cut = useCallback((id: string, s: PaperShape) => set((c) => ({ ...c, [id]: s })), []);
  return (
    <EverydayFonts {...FONTS}>
      <View style={{ flex: 1 }}>
        <PaperChain items={YEAR} cuts={cuts} onCut={cut} title="My 2026" onShare={show} onAgain={() => set({})} />
        {picture ? <Pressable accessibilityRole="button" accessibilityLabel="Close the picture" onPress={() => show('')} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFD23F', alignItems: 'center', justifyContent: 'center', gap: 16 }}><SvgXml xml={picture} width={300} height={400} /><T s={16} c="#2E1500">The picture your app gets to share. Tap to close.</T></Pressable> : null}
      </View>
    </EverydayFonts>
  );
}
