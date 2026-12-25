# Also in the box

The 21 live kits are the main event. The same `src` folder also holds three smaller sets, built the same way: real physics, a screen reader action for every gesture, and one `tone` prop for colour. You'll find them in the demo app's other tabs.

- [Everyday](#everyday): 17 common controls with new behaviour
- [Liquid](#liquid): 5 controls made of one drop that splits, pours and melts back together
- [Paper chain](#paper-chain): turn someone's numbers into something they cut out and hang up

## Everyday

```tsx
import { ReluctantDelete, TONES } from './tracklings';

<ReluctantDelete losing={photos.length} what="48 photos" onDelete={remove} tone={TONES.plum}>
  <Text>Coorg weekend</Text>
</ReluctantDelete>
```

| Component | Use it for | What's different |
| --- | --- | --- |
| `TetheredForm` | Submit | The button is tied to each unfinished field. Pull it and they tug |
| `DustyCard` | Old data | Gathers dust with age. Wipe it to refresh |
| `SandSlider` | A value you're unsure of | Push the heap flat to say "roughly" |
| `UmbrellaCounter` | How many people | Stretch the umbrella until everyone fits |
| `ReluctantDelete` | Delete | Sticks harder the more you'd lose |
| `KeyCompare` | Choosing a product | Needs are pins, options are keys. Only a fit turns |
| `HeavyPay` | Slide to pay | The amount has mass. Small flicks, large has to be pushed |
| `DryingList` | Undo | Leaves a wet mark where the row was, until it dries |
| `SnoozeSling` | Snooze | Pull back further to snooze longer |
| `SieveFilter` | Filters | Shake the phone and the rest falls through |
| `LinkedTanks` | Splitting a budget | Levels in joined tanks. The total can't change |
| `LightTable` | Finding a shared time | Lay one week over the other. Light means both free |
| `KnockingAlert` | In-app alerts | Knocks as hard as it matters, leaves a note if ignored |
| `ThreadBack` | Back button | Pull the thread to go back several screens |
| `FeelPicker` | Numbers | Teeth and buzzes you can count without looking |
| `Pocket` | Carrying things between screens | Sags with what's in it |
| `TugPoll` | Two-way polls | Your vote joins the rope |

Every component takes a `tone` (`field`, `ink`, `soft`, `prop`). Use one from `TONES` or pass your own.
Wrap the app in `<EverydayFonts regular bold>` to set fonts, and put `<PocketProvider>` above your navigator.
All of them have a screen reader action for the gesture.

`DryingList` calls `onGone` when the mark dries, and also if the list unmounts first. Delete on the server there, not on swipe.
`HeavyPay` only reports that the slide finished. Confirm the payment with your provider as usual.

## Liquid

The control, the choice and the answer are the same drop. Nothing opens or closes, it only changes shape.

| Component | Use it for | How it works |
| --- | --- | --- |
| `PourSplit` | Splitting a bill | Drag from the bill to a person and hold. It pours until you let go, and catches at a fair share |
| `MeltFilter` | Filters with and/or | Drops melted together mean "and". Drops apart mean "or" |
| `MeltCalendar` | Dates with gaps | Drag across days, then tap one to take it out |
| `CutHours` | Opening hours | Swipe down through the day to cut a break. Push the pieces together to close it |
| `DripTimes` | Reminders per day | Turn the tap. Each drop that lands is one more time |

```tsx
const [amounts, setAmounts] = useState([0, 0, 0]);
<PourSplit total={2400} step={10} shares={people.map((p, i) => ({ ...p, amount: amounts[i] }))}
  onChange={setAmounts} format={(n) => `₹${n}`} tone={TONES.plum} />
```

Make your own with `usePool` (one spring loop for the whole shape, asleep when still), `drop`, `neck` and `skin`.
It draws plain SVG paths, so there's no Skia and no extra dependency.

## Paper chain

A milestone or year-in-review screen people make with their own hands. Twelve runs is a strip of paper folded twelve times. They cut the stack with a finger, pull it open, and all twelve are holding hands. At the end every chain hangs on one wall.

```tsx
const [cuts, setCuts] = useState({});

<PaperChain
  title="My 2026"
  items={[{ id: 'runs', title: 'morning runs', count: 12 }, { id: 'books', title: 'books finished', count: 5 }]}
  cuts={cuts}
  onCut={(id, shape) => setCuts((c) => ({ ...c, [id]: shape }))}
  onShare={(svg) => sharePicture(svg)}
/>
```

- **The wall is an honest chart.** Every panel is the same size, so a chain twice as long means twice as many.
- **The cutting is real.** Cut to an edge, draw a ring to punch a hole, cut through a hole. Cut a whole fold off and it stops you, because the chain would fall apart.
- `cuts` is plain JSON, so save it with the user's data and the wall looks the same next time.
- Counts over 36 use one panel for every few, and the label says how many.
- `onShare` gives you an SVG. `wallSvg()` makes the same picture on a server. Turning it into a PNG on the phone is up to your app.
- "Cut it for me" has five ready-made designs, for anyone who can't or doesn't want to draw.
