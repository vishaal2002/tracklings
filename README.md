<div align="center">

<a href=".github/media/film.mp4"><img src=".github/media/film.webp" width="860" alt="A bowl of noodles falls on a progress bar and snaps it. The screen fills with colour, a ball is thrown, characters flash past one a beat, and a deck of 21 cards is dealt out and changes colour."></a>

# Tracklings

**21 live status cards for React Native, each with a character you can pick up and throw.**

Food orders, rides, flights, parking, workouts, water. Pass the state, and the scene plays itself.

[![Buy me a coffee](https://img.shields.io/badge/Buy_me_a_coffee-FFCB2E?style=for-the-badge&logo=buymeacoffee&logoColor=2B1B05)](https://buymeacoffee.com/vishaalkarthik)
[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-17181C?style=for-the-badge&logo=githubsponsors&logoColor=EA4AAA)](https://github.com/sponsors/vishaal2002)
[![MIT licence](https://img.shields.io/badge/licence-MIT-17181C?style=for-the-badge)](LICENSE)
[![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-17181C?style=for-the-badge&logo=expo&logoColor=white)](#get-started)

[**Try them live**](https://tracklings-kit.vercel.app) · [Get started](#get-started) · [All 21 kits](#the-kits) · [Make it yours](#make-it-yours) · [Widgets](#outside-the-app) · [Watch the film with sound](.github/media/film.mp4)

</div>

## Why

A progress bar tells you 60%. It doesn't tell you how to feel about it.

A Trackling carries your order down the street, worries when it's late, and jumps when it arrives. You give it plain data and it does the rest:

- **Every state is designed.** Late, offline, paused, cancelled, failed and done all have their own words, colour and face.
- **Everything can be touched.** Characters are poked, held, thrown and dropped, with real physics and haptics.
- **One colour is enough.** Text, scenery and character are worked out from it, and the words stay readable.
- **Three sizes.** `card` for the full scene, `row` for lists, `chip` for headers.
- **Outside the app too.** The same data drives an Android live notification and a home screen widget.
- **You own the code.** It's copied into your app, so change anything.

## Get started

**1. Add what the cards draw with.** These versions are picked for your Expo SDK:

```sh
npx expo install react-native-gesture-handler react-native-reanimated \
  react-native-worklets react-native-svg expo-haptics
```

**2. Copy the kits into your app:**

```sh
npx degit vishaal2002/tracklings/src src/tracklings
```

**3. Use one:**

```tsx
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FoodOrder } from './src/tracklings';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, justifyContent: 'center', padding: 16 }}>
      <FoodOrder step="on_the_way" within={0.4} eta={13} />
    </GestureHandlerRootView>
  );
}
```

Change `step` to `nearby`, then `delivered`, and watch it get there.

Built and tested with Expo SDK 58, React Native 0.88 and the New Architecture.

## The kits

<table>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/food-order.webp" alt="FoodOrder card"><br><code>FoodOrder</code><br><sub>Throw the bowl. Knock on the door</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/parcel.webp" alt="Parcel card"><br><code>Parcel</code><br><sub>Drag it through the scanner</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/ride.webp" alt="Ride card"><br><code>Ride</code><br><sub>Tap the car, the lights flash</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/flight.webp" alt="Flight card"><br><code>Flight</code><br><sub>Tap for a loop the loop</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/home-service.webp" alt="HomeService card"><br><code>HomeService</code><br><sub>Something jumps out of the toolbox</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/workout.webp" alt="Workout card"><br><code>Workout</code><br><sub>Lift the kettlebell and drop it</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/parking.webp" alt="Parking card"><br><code>Parking</code><br><sub>Turn the dial to add time</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/cooking.webp" alt="Cooking card"><br><code>Cooking</code><br><sub>Slide the ruler to change the timer</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/focus.webp" alt="Focus card"><br><code>Focus</code><br><sub>Pinch out the flame to pause</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/bike-rental.webp" alt="BikeRental card"><br><code>BikeRental</code><br><sub>Flick the wheel</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/charging.webp" alt="Charging card"><br><code>Charging</code><br><sub>Drag the line to set the limit</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/queue-token.webp" alt="QueueToken card"><br><code>QueueToken</code><br><sub>Poke the people in front</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/match-score.webp" alt="MatchScore card"><br><code>MatchScore</code><br><sub>Throw the ball at the walls</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/run.webp" alt="RunTracker card"><br><code>RunTracker</code><br><sub>Slide along the hill for splits</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/upload.webp" alt="Upload card"><br><code>Upload</code><br><sub>Tap a tile to send a wave</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/money-transfer.webp" alt="Transfer card"><br><code>Transfer</code><br><sub>Tap the coin on its tightrope</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/bus-or-train.webp" alt="Transit card"><br><code>Transit</code><br><sub>Pull the cord for your stop</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/event.webp" alt="EventCountdown card"><br><code>EventCountdown</code><br><sub>Move the spotlights</sub></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src=".github/media/kits/medicine.webp" alt="Medicine card"><br><code>Medicine</code><br><sub>Hold the pill until it pops</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/water.webp" alt="Water card"><br><code>Water</code><br><sub>Tap the glass to pour</sub></td>
    <td width="33%" valign="top"><img src=".github/media/kits/savings.webp" alt="Savings card"><br><code>Savings</code><br><sub>Tap the pig, a coin jumps out</sub></td>
  </tr>
</table>

Every prop is typed. See [`src/core/types.ts`](src/core/types.ts), or run the site with `npm run web` and press "Copy code" under any card.

## Bad news is designed too

<img src=".github/media/states.webp" width="720" alt="One flight card in four states: on time, late, offline and cancelled. The plane looks worried when late, and the colour drains when offline or cancelled.">

```tsx
<Flight step="boarding" from="CJB" to="BLR" gate="4" status="late" note="New time 18:40" />
```

`status` is one of `live`, `late`, `offline`, `paused`, `cancelled`, `failed` or `done`. `note` replaces the second line, so use it for refunds, charges and names. The built-in words never promise anything about money.

## Some touches do real work

| Kit | Gesture | You get |
| --- | --- | --- |
| `Parking` | Turn the dial | `onAddTime(minutes)` |
| `Cooking` | Slide the ruler | `onAddTime(minutes)`, negative to stop sooner |
| `Charging` | Drag the line | `onSetTarget(percent)` |
| `Focus` | Pinch the flame, tap the wick | `onPause(true)`, `onPause(false)` |
| `Water` | Tap the glass | `onLog(ml)` |
| `Medicine` | Hold the next pill | `onLog(1)` |

Leave a handler out and the control springs back. Screen readers are offered the same actions.

## Make it yours

<img src=".github/media/colours.webp" width="720" alt="Four cards repainted in blue, black, lilac and red">

```tsx
<Water ml={1000} goalMl={2500} colors={{ field: '#0A5CFF' }} radius={16} scheme="dark" />
```

Or set it once for the whole app. Themes nest, and a card's own props always win:

```tsx
<TracklingsTheme
  scheme="auto"                       // light, dark, or follow the phone
  fonts={{ regular: 'Inter', bold: 'Inter-Bold' }}
  radius={20}
  haptics={false}
  kits={{ food: { colors: { field: '#E23744' } } }}
  words={(m, state) => (m.kit === 'food' && m.status === 'done' ? { headline: 'Bon appétit' } : undefined)}
>
```

| Change | With |
| --- | --- |
| Size | `size`: `card`, `row` or `chip` |
| Colours | `colors`: `field`, and optionally `ink`, `soft`, `prop`, `text`, `face`, `shade` |
| Dark mode | `scheme`: `light`, `dark` or `auto` |
| Corners | `radius`. Rows, chips and buttons follow in proportion |
| Wording or language | `words`. Return only the parts you want to replace |
| The character | `art`: your own shapes on a 100 x 100 grid, feet at y = 92 |
| A button | `action={{ label, onPress }}`, or `onPress` to make the whole card one |

## Long lists

`TracklingsDeck` stacks cards as you scroll, builds the nearby ones ahead of time, and puts the rest to sleep. `TracklingsDepth` makes cards react as the phone tilts. Both are optional.

```tsx
<TracklingsDepth>
  <TracklingsDeck items={orders} keyOf={(o) => o.id} render={(o, visible) => <FoodOrder {...o} visible={visible} />} />
</TracklingsDepth>
```

## Outside the app

<img src=".github/media/android.webp" width="720" alt="The same ride on an Android home screen widget and in a live notification">

```ts
import { toMoment } from './src/tracklings';
import { startTracking, stopTracking } from './outside';

const moment = toMoment('ride', { step: 'arriving', eta: 2 });
await startTracking('ride-123', moment, { deepLink: 'myapp://rides/123' });
await stopTracking('ride-123');
```

Android only for now, and it needs a development build because Expo Go can't load native code.

<details>
<summary><b>Set it up in your app</b></summary>

1. Install [Voltra](https://github.com/callstackincubator/voltra), which draws the native side:
   ```sh
   npx expo install expo-notifications @use-voltra/android @use-voltra/android-client @use-voltra/metro
   ```
2. Copy the [`outside`](outside), [`widgets`](widgets) and [`assets/voltra-android`](assets/voltra-android) folders to the root of your project. In the first two, change `../src/` to `../src/tracklings/`.
3. Copy the `expo-notifications` and `@use-voltra/android-client` entries from [`app.json`](app.json), and [`metro.config.js`](metro.config.js).
4. Run `npx expo run:android`.

The notification and widget don't read the theme, because `toMoment` also runs on a server. Pass it the same look: `toMoment('food', state, Date.now(), { colors: { field: '#E23744' } })`.

</details>

## Good manners

- Physics runs on the UI thread and stops when nothing moves.
- Characters are picked up after a 140 ms hold, so scrolling never grabs one.
- With reduced motion on, throws, tilt, blinking and confetti switch off.
- Text scales with the phone's font size, and each card reads out as one clear sentence.

## Run the demo

```sh
git clone https://github.com/vishaal2002/tracklings
cd tracklings
npm install
npx expo run:android   # or: npm run web
```

On the web you get the site at `/`, the demo app at `/?app` and the film at `/?film`.

## Not yet

- iPhone Live Activities and widgets. The cards themselves are plain React Native.
- Push updates from a server. Notification updates come from the running app for now.
- More than one widget. There's one, and it shows the latest thing you tracked.
- Measured speed on real phones. So far it has run on the web and an Android emulator, not on an iPhone, so reports from real devices are very welcome.

## Also in the box

17 everyday controls, 5 liquid ones and a paper chain you cut with your finger. [Have a look](docs/more.md).

## Buy me a coffee

Tracklings is free for any app, including paid ones. If it saves you an afternoon:

<a href="https://buymeacoffee.com/vishaalkarthik"><img src=".github/media/coffee.webp" width="420" alt="Buy me a coffee"></a>

Using it at work? [Sponsor it monthly on GitHub](https://github.com/sponsors/vishaal2002). A star helps too, and so does showing me what you built.

## Contributing

Bug reports and new characters are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence and thanks

[MIT](LICENSE) © Vishaal Karthik

- [Reanimated](https://github.com/software-mansion/react-native-reanimated) and [Gesture Handler](https://github.com/software-mansion/react-native-gesture-handler) for the motion
- [Voltra](https://github.com/callstackincubator/voltra) for the native notification and widget
- [emilkowalski/skills](https://github.com/emilkowalski/skills) for motion rules and easing curves
- [Versilian Studios](https://github.com/sgossner/VCSL) for the public domain orchestra in the film. The music was written for it
- Gabarito and Host Grotesk, SIL Open Font License
