import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { clockTime, CutHours, daysIn, DripTimes, evenly, EverydayFonts, MeltCalendar, MeltFilter, passes, PourSplit, sayMix, TONES, type Block, type Mix, type Stretch } from '../src';
import { chance, Key, T } from '../src/everyday/base';
import { FONTS } from './controls';
import { Band, rupee } from './everyday';

const Say = ({ children, c }: { children: string; c: string }) => <T s={26} b c={c} style={{ letterSpacing: -0.4, minHeight: 66 }} lines={2}>{children}</T>;
const Row = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>{children}</View>;

const BILL = 2400, PEOPLE = ['You', 'Meera', 'Ravi', 'Asha'];
function Pour() {
  const t = TONES.plum, [a, set] = useState([0, 0, 0, 0]);
  return <><PourSplit total={BILL} step={10} shares={PEOPLE.map((name, i) => ({ id: name, name, amount: a[i]! }))} onChange={set} format={rupee} tone={t} />
    <Row><Key label="Split evenly" tone={t} onPress={() => set(evenly(BILL, 4, 10))} /><Key label="Start again" quiet tone={t} onPress={() => set([0, 0, 0, 0])} /></Row></>;
}
const TAGS = [['veg', 'Veg'], ['spicy', 'Spicy'], ['fast', 'Under 20 min'], ['cheap', 'Under ₹200'], ['new', 'New'], ['near', 'Nearby']].map(([id, label]) => ({ id: id!, label: label! }));
const LOWER: Record<string, string> = { veg: 'veg', spicy: 'spicy', fast: 'under 20 min', cheap: 'under ₹200', new: 'new', near: 'nearby' };
const PLACES = Array.from({ length: 64 }, (_, i) => TAGS.filter((_, k) => chance(i, k + 3) < 0.48).map((t) => t.id));
function Melt() {
  const t = TONES.cobalt, [m, set] = useState<Mix>([['veg', 'spicy']]), n = PLACES.filter((p) => passes(p, m)).length;
  return <><Say c={t.ink}>{sayMix(m, (id) => LOWER[id]!)}</Say><MeltFilter tags={TAGS} mix={m} onChange={set} tone={t} /><T s={17} c={t.ink} style={{ marginTop: 10 }}>{`${n} ${n === 1 ? 'dish' : 'dishes'}`}</T></>;
}
function Days() {
  const t = TONES.brick, [s, set] = useState<Stretch | null>({ from: 12, to: 20, except: [17] }), n = s ? daysIn(s).length : 0;
  const words = !s ? 'Drag across some days' : s.from === s.to ? `${s.from} January` : `${s.from} to ${s.to} January${s.except.length ? `, not ${s.except.join(' or ')}` : ''}`;
  return <><Say c={t.ink}>{words}</Say><MeltCalendar year={2027} month={1} value={s} onChange={set} label={(d) => `${d} January`} tone={t} /><T s={17} c={t.ink} style={{ marginTop: 8 }}>{n === 1 ? '1 day of leave' : `${n} days of leave`}</T></>;
}
function Hours() {
  const t = TONES.pine, [b, set] = useState<Block[]>([[540, 1200]]), total = b.reduce((a, [x, y]) => a + y - x, 0) / 60;
  return <><Say c={t.ink}>{b.map(([x, y]) => `${clockTime(x)} to ${clockTime(y)}`).join(', then ')}</Say><CutHours blocks={b} open={360} close={1380} onChange={set} tone={t} /><T s={17} c={t.ink}>{`Open ${total} hours`}</T></>;
}
function Drip() {
  const t = TONES.night, [x, set] = useState([540, 1260]);
  return <><DripTimes times={x} from={480} to={1320} max={7} onChange={set} tone={t} /><T s={26} b c={t.ink} style={{ marginTop: 8 }}>{x.length === 1 ? 'Once a day' : x.length === 2 ? 'Twice a day' : `${x.length} times a day`}</T></>;
}

export const LIQUID: [string, string, string, keyof typeof TONES, () => ReactNode][] = [
  ['pour', 'Pour split', 'Drag from the bill to a person and hold. It pours until you let go.', 'plum', () => <Pour />],
  ['melt', 'Melt filter', 'Tap to use one. Melt two together for “and”. Pull them apart for “or”.', 'cobalt', () => <Melt />],
  ['days', 'Melt calendar', 'Run a finger across the days. Tap one in the middle to take it out.', 'brick', () => <Days />],
  ['hours', 'Cut hours', 'Swipe down through the day to cut a break. Drag the ends to stretch.', 'pine', () => <Hours />],
  ['drip', 'Drip times', 'Turn the tap for more reminders. Slide a drop to change its time.', 'night', () => <Drip />],
];
export function Liquid({ only }: { only?: string }) {
  const [n, more] = useState(only ? 99 : 2);
  useEffect(() => { if (n >= LIQUID.length) return; const t = setTimeout(() => more((x) => x + 1), 60); return () => clearTimeout(t); }, [n]);
  return <EverydayFonts {...FONTS}>{LIQUID.filter(([id]) => !only || only.split(',').includes(id)).slice(0, n).map(([id, name, how, tone, render]) => <Band key={id} id={id} name={name} how={how} tone={TONES[tone]}>{render()}</Band>)}</EverydayFonts>;
}
