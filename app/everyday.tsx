import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Carry, DryingList, DustyCard, EverydayFonts, FeelPicker, HeavyPay, KeyCompare, KnockingAlert, LightTable, LinkedTanks, Pocket, PocketProvider, ReluctantDelete, SandSlider, SieveFilter, SnoozeSling, TetheredForm, ThreadBack, TONES, TugPoll, UmbrellaCounter, usePocket, type Side, type Slot, type Tone, type Urgency } from '../src';
import { Key, T } from '../src/everyday/base';
import { FONTS } from './controls';

export const rupee = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function Band({ id, name, how, tone, children }: { id: string; name: string; how: string; tone: Tone; children: ReactNode }) {
  return (
    <View testID={id} style={{ backgroundColor: tone.field, paddingTop: 34, paddingBottom: 40, overflow: 'hidden' }}>
      <View style={{ paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <T s={34} b c={tone.ink} style={{ letterSpacing: -0.6 }}>{name}</T>
        <T s={17} c={tone.ink} style={{ marginTop: 4, marginBottom: 24, maxWidth: 420 }}>{how}</T>
        {children}
      </View>
    </View>
  );
}
const Row = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>{children}</View>;

function Tether() {
  const [v, set] = useState({ name: 'Meera Nair', phone: '', city: '' }), [sent, setSent] = useState(false);
  const put = (k: keyof typeof v) => (s: string) => { setSent(false); set((o) => ({ ...o, [k]: s })); };
  return <TetheredForm tone={TONES.cobalt} submit={sent ? 'Booked' : 'Book the table'} onSubmit={() => setSent(true)} fields={[
    { id: 'name', label: 'Name', value: v.name, onChange: put('name'), done: v.name.trim().length > 1 },
    { id: 'phone', label: 'Phone', value: v.phone, onChange: put('phone'), done: v.phone.replace(/\D/g, '').length >= 10, keyboard: 'phone-pad' },
    { id: 'city', label: 'City', value: v.city, onChange: put('city'), done: v.city.trim().length > 2 },
  ]} />;
}
function Tanks() {
  const [t, set] = useState([{ id: 'stay', label: 'Stay', amount: 18000 }, { id: 'food', label: 'Food', amount: 9000 }, { id: 'travel', label: 'Travel', amount: 8000 }, { id: 'fun', label: 'Fun', amount: 5000 }]), [l, lock] = useState<string[]>(['stay']);
  const change = useCallback((a: number[]) => set((o) => o.map((x, i) => ({ ...x, amount: a[i]! }))), []);
  return <LinkedTanks tanks={t} locked={l} step={500} tone={TONES.blush} format={(n) => (n ? `₹${(n / 1000).toLocaleString('en-IN')}k` : '₹0')} onChange={change} onLock={(id) => lock((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))} />;
}
function Sand() {
  const [v, set] = useState({ v: 12, s: 2 });
  const say = (n: number, s: number) => (s === 0 ? `Exactly ${n} days` : s === 1 ? `About ${n} days` : `${Math.max(1, n - s)} to ${Math.min(30, n + s)} days`);
  return <SandSlider value={v.v} spread={v.s} min={1} max={30} maxSpread={8} onChange={(a, s) => set({ v: a, s })} say={say} tone={TONES.pine} />;
}
function Keys() {
  const [n, set] = useState([5, 4, 3]);
  return <KeyCompare tone={TONES.sky} criteria={['Battery', 'Camera', 'Light']} needs={n} onNeeds={set} options={[{ id: 'a', name: 'Pebble 4', specs: [9, 4, 6] }, { id: 'b', name: 'Arc Mini', specs: [4, 8, 9] }, { id: 'c', name: 'Slate Pro', specs: [7, 9, 3] }]} />;
}
function Umbrella() { const [n, set] = useState(3); return <UmbrellaCounter count={n} max={6} onChange={set} tone={TONES.marigold} />; }
function Delete() {
  const all = useMemo(() => [{ id: 'one', title: 'Blurry photo', what: '1 photo', losing: 1 }, { id: 'trip', title: 'Coorg weekend', what: '48 photos', losing: 48 }, { id: 'all', title: 'Everything since 2019', what: '12,400 photos', losing: 12400 }], []);
  const [gone, set] = useState<string[]>([]);
  return <View style={{ gap: 10, minHeight: 272 }}>
    {all.filter((x) => !gone.includes(x.id)).map((x) => <ReluctantDelete key={x.id} losing={x.losing} what={x.what} onDelete={() => set((g) => [...g, x.id])} tone={TONES.plum}><T s={20} b c={TONES.plum.field}>{x.title}</T><T s={15} c={TONES.plum.field}>{x.what}</T></ReluctantDelete>)}
    {gone.length > 0 && <Row><Key label="Put them back" tone={TONES.plum} onPress={() => set([])} /></Row>}
  </View>;
}
function Pay() {
  const [a, set] = useState(4800), [paid, pay] = useState(false);
  return <><HeavyPay amount={a} label={rupee(a)} light={50} heavy={60000} paid={paid} onPay={() => pay(true)} tone={TONES.stone} />
    <Row>{[60, 4800, 54000].map((n) => <Key key={n} label={rupee(n)} quiet={n !== a} tone={TONES.stone} onPress={() => { pay(false); set(n); }} />)}</Row></>;
}
const TODO = [{ id: '1', title: 'Renew bike insurance' }, { id: '2', title: 'Call the plumber' }, { id: '3', title: 'Book train to Madurai' }];
function Drying() {
  const [items, set] = useState(TODO);
  return <><View style={{ height: 214 }}><DryingList items={items} onGone={(id) => set((l) => l.filter((x) => x.id !== id))} tone={TONES.brick} /></View>{items.length < 3 && <Row><Key label="Start again" quiet tone={TONES.brick} onPress={() => set(TODO)} /></Row>}</>;
}
function Sling() {
  const [away, set] = useState(false);
  useEffect(() => { if (!away) return; const t = setTimeout(() => set(false), 2600); return () => clearTimeout(t); }, [away]);
  return <SnoozeSling away={away} title="It" onSnooze={() => set(true)} tone={TONES.mint} choices={[{ label: 'In 10 minutes', minutes: 10 }, { label: 'In an hour', minutes: 60 }, { label: 'This evening', minutes: 360 }, { label: 'Tomorrow', minutes: 1440 }]}><T s={19} b c={TONES.mint.field}>Water the plants</T><T s={15} c={TONES.mint.field}>Due now</T></SnoozeSling>;
}
const DISHES = [['Dosa', 'veg'], ['Biryani', 'spicy'], ['Idli', 'veg'], ['Paneer tikka', 'veg spicy'], ['Fish curry', 'spicy'], ['Pongal', 'veg'], ['Chilli chicken', 'spicy'], ['Appam', 'veg'], ['Gobi 65', 'veg spicy'], ['Prawn fry', 'spicy']].map(([label, tags]) => ({ id: label!, label: label!, tags: tags! }));
function Sieve() {
  const [f, set] = useState('');
  const keep = useMemo(() => DISHES.filter((d) => d.tags.includes(f)).map((d) => d.id), [f]);
  return <><View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>{[['', 'All'], ['veg', 'Veg'], ['spicy', 'Spicy']].map(([k, l]) => <Key key={l} label={l!} quiet={f !== k} tone={TONES.cobalt} onPress={() => set(k!)} />)}</View><SieveFilter items={DISHES} keep={keep} tone={TONES.cobalt} /></>;
}
const free = (s: string) => s.split('|').map((d) => [...d].map((c) => c === '.'));
const MINE = free('.##..###|...##..#|#..##...|##....##|....###.'), THEIRS = free('##..#...|.##...##|#...#.##|#.##..#.|##..#..#');
function Films() {
  const [p, set] = useState<Slot | null>(null);
  return <LightTable mine={MINE} theirs={THEIRS} name="Meera" days={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']} hour={(h) => `${((h + 9) % 12) || 12}${h + 9 < 12 ? 'am' : 'pm'}`} picked={p} onPick={set} tone={TONES.night} />;
}
function Dusty() {
  const [age, set] = useState(170), [n, setN] = useState(182400);
  const t = TONES.blush;
  return <DustyCard age={age} stale={180} height={196} label={`Sales today ${rupee(n)}, ${age ? `${age} minutes old` : 'just updated'}`} dust="#C08FA0" onRefresh={() => { set(0); setN(196750); setTimeout(() => set(170), 6000); }} tone={t}>
    <View style={{ padding: 24, flex: 1, justifyContent: 'space-between' }}><T s={18} c={t.ink}>Sales today</T><T s={52} b c={t.ink} style={{ letterSpacing: -1 }}>{rupee(n)}</T><T s={16} c={t.ink}>{age ? 'Nearly 3 hours old' : 'Just updated'}</T></View>
  </DustyCard>;
}
function Feel() {
  const [n, set] = useState(23), [h, hide] = useState(false);
  return <><FeelPicker value={n} min={0} max={100} unit="percent tip" hidden={h} onChange={set} tone={TONES.pine} /><Row><Key quiet label={h ? 'Show the number' : 'Hide the number'} tone={TONES.pine} onPress={() => hide(!h)} /></Row></>;
}
const NEXT: Record<string, string[]> = { Shop: ['Shoes', 'Bags'], Shoes: ['Running', 'Sandals'], Bags: ['Totes'], Running: ['Size guide'], Sandals: ['Size guide'], Totes: ['Care'] };
function Thread() {
  const [trail, set] = useState(['Shop', 'Shoes', 'Running', 'Size guide']), here = trail[trail.length - 1]!, t = TONES.sky;
  return <View style={{ minHeight: 236 }}><ThreadBack trail={trail} onBack={(k) => set((x) => x.slice(0, -k))} tone={t} />{NEXT[here] ? <Row>{NEXT[here]!.map((x) => <Key key={x} label={`Open ${x.toLowerCase()}`} tone={t} quiet onPress={() => set((o) => [...o, x])} />)}</Row> : <T s={17} c={t.ink} style={{ marginLeft: 58, marginTop: 6 }}>You are three screens in.</T>}</View>;
}
const PLACES = [{ id: 'fort', label: 'Fort walk' }, { id: 'cafe', label: 'Kochi café' }, { id: 'boat', label: 'Boat ride' }, { id: 'spice', label: 'Spice shop' }];
function PocketScreen() {
  const t = TONES.marigold, { things, empty } = usePocket(), [tab, go] = useState(0), [plan, add] = useState<string[]>([]);
  return <>
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14, zIndex: 0 }}>{['Places', 'My plan'].map((l, i) => <Key key={l} label={l} quiet={tab !== i} tone={t} onPress={() => go(i)} />)}</View>
    <View style={{ minHeight: 160, zIndex: 2 }}>
      {tab === 0 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{PLACES.map((p) => <Carry key={p.id} thing={p} style={{ width: '47%', flexGrow: 1 }}><View style={{ height: 74, borderRadius: 18, backgroundColor: t.prop, justifyContent: 'center', paddingHorizontal: 18 }}><T s={18} b c={t.ink}>{p.label}</T></View></Carry>)}</View>
        : <View style={{ gap: 8 }}>{plan.length === 0 && <T s={17} c={t.ink}>{things.length ? 'Tap something in the pocket to add it here.' : 'Pick up a place first, then come back.'}</T>}{plan.map((p, i) => <T key={p} s={24} b c={t.ink}>{`${i + 1}. ${p}`}</T>)}{plan.length > 0 && <Row><Key label="Clear" quiet tone={t} onPress={() => { add([]); empty(); }} /></Row>}</View>}
    </View>
    <Pocket tone={{ ...t, prop: '#FFF4D2', field: t.field }} onTake={(x) => { if (tab === 1) add((l) => [...l, x.label]); }} />
  </>;
}
function Knock() {
  const t = TONES.brick, [u, set] = useState<Urgency | null>(null), [open, setOpen] = useState(false), [n, again] = useState(0);
  return <View style={{ marginHorizontal: -20, height: 196 }}>
    {/* Silent until you ask, so the demo never buzzes from off screen. */}
    {u ? <KnockingAlert key={n} from="Ravi" height={132} urgency={u} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} tone={t}><T s={22} b c={t.field}>Ravi is at the gate</T><T s={17} c={t.field}>He has the parcel and needs the code.</T></KnockingAlert> : <View style={{ height: 26, backgroundColor: t.ink }} />}
    <View style={{ paddingHorizontal: 20, paddingTop: u ? 62 : 36 }}><Row>{(['whenever', 'soon', 'now'] as const).map((k) => <Key key={k} label={k === 'whenever' ? 'Whenever' : k === 'soon' ? 'Soon' : 'Right now'} quiet={u !== k} tone={t} onPress={() => { setOpen(false); set(k); again((x) => x + 1); }} />)}</Row></View>
  </View>;
}
function Tug() {
  const [mine, set] = useState<Side | null>(null), base = { a: 7, b: 9 };
  return <TugPoll a="Beach" b="Hills" votes={{ a: base.a + (mine === 'a' ? 4 : 0), b: base.b + (mine === 'b' ? 4 : 0) }} mine={mine} onVote={set} tone={TONES.mint} />;
}

export const EVERYDAY: [string, string, string, keyof typeof TONES, () => ReactNode][] = [
  ['tether', 'Tethered submit', 'Pull the button down. It shows you what is holding it back.', 'cobalt', () => <Tether />],
  ['dusty', 'Dusty data', 'Old numbers gather dust. Wipe them clean to refresh.', 'blush', () => <Dusty />],
  ['sand', 'Sand slider', 'Slide the heap to choose. Push it flat when you’re not sure.', 'pine', () => <Sand />],
  ['umbrella', 'Umbrella counter', 'Stretch the umbrella until everyone fits.', 'marigold', () => <Umbrella />],
  ['delete', 'Reluctant delete', 'Swipe left. The more you’d lose, the harder it holds on.', 'plum', () => <Delete />],
  ['keys', 'Key compare', 'Pull the pins down to what you need. Only the right phone turns.', 'sky', () => <Keys />],
  ['pay', 'Heavy pay', 'Slide the weight across. Bigger amounts take more push.', 'stone', () => <Pay />],
  ['drying', 'Drying undo', 'Swipe a row away. Touch the wet mark before it dries to undo.', 'brick', () => <Drying />],
  ['sling', 'Snooze sling', 'Pull it back further to snooze it longer, then let go.', 'mint', () => <Sling />],
  ['sieve', 'Sieve filter', 'Choose a filter, then shake your phone.', 'cobalt', () => <Sieve />],
  ['tanks', 'Linked tanks', 'Drag a level. The rest make room, and the total never changes.', 'blush', () => <Tanks />],
  ['films', 'Light table', 'Slide one week over the other. Light means you’re both free.', 'night', () => <Films />],
  ['knock', 'Knocking alert', 'Choose how urgent it is. Then pull the wall down to answer.', 'brick', () => <Knock />],
  ['thread', 'Thread back', 'Tap the ring to go back one. Pull it down to go back further.', 'sky', () => <Thread />],
  ['feel', 'Feel picker', 'Drag the teeth without looking. Tap to feel the number again.', 'pine', () => <Feel />],
  ['pocket', 'Pocket', 'Hold a place, drop it in, then switch screens. It comes with you.', 'marigold', () => <PocketProvider><PocketScreen /></PocketProvider>],
  ['tug', 'Tug poll', 'Pick a side and pull.', 'mint', () => <Tug />],
];

export function Everyday({ only }: { only?: string }) {
  // The first few bands draw straight away. The rest follow, so opening is instant.
  const [n, more] = useState(only ? 99 : 3);
  useEffect(() => { if (n >= EVERYDAY.length) return; const t = setTimeout(() => more((x) => x + 2), 60); return () => clearTimeout(t); }, [n]);
  return <EverydayFonts {...FONTS}>{EVERYDAY.filter(([id]) => !only || only.split(',').includes(id)).slice(0, n).map(([id, name, how, tone, render]) => <Band key={id} id={id} name={name} how={how} tone={TONES[tone]}>{render()}</Band>)}</EverydayFonts>;
}
