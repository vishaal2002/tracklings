import { memo } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { FACE } from '../character/art';
import type { Mood } from '../core/types';

/** A round head from the same family as the kit characters. */
export const Head = memo(function Head({ size, mood, skin, ink }: { size: number; mood: Mood; skin: string; ink: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Circle cx={30} cy={30} r={29} fill={skin} />
      <G x={30} y={32} scale={0.98}>
        {FACE[mood].map((m, i) => m.kind === 'line' ? <Path key={i} d={m.d} stroke={ink} strokeWidth={3.8} strokeLinecap="round" fill="none" /> : <Path key={i} d={m.d} fill={m.kind === 'glint' ? '#FFFFFF' : ink} />)}
      </G>
    </Svg>
  );
});
