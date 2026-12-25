import { STEPS } from '../src/core/moment';
import type { KitId, KitStates } from '../src/core/types';

export const KITS: [KitId, string][] = [
  ['food', 'Food order'], ['parcel', 'Parcel'], ['ride', 'Ride'], ['flight', 'Flight'], ['service', 'Home service'],
  ['workout', 'Workout'], ['parking', 'Parking'], ['cooking', 'Cooking'], ['focus', 'Focus'], ['rental', 'Bike rental'],
  ['charging', 'Charging'], ['queue', 'Queue token'], ['match', 'Match score'], ['run', 'Run'], ['upload', 'Upload'],
  ['transfer', 'Money transfer'], ['transit', 'Bus or train'], ['event', 'Event'],
  ['medicine', 'Medicine'], ['water', 'Water'], ['savings', 'Savings'],
];

const step = <S extends string>(list: readonly S[], p: number) => {
  const x = Math.min(0.9999, p) * (list.length - 1), i = Math.floor(x);
  return p >= 1 ? { step: list[list.length - 1]!, within: 0 } : { step: list[i]!, within: x - i };
};
const span = (minutes: number, p: number, now: number) => ({ startedAt: now - p * minutes * 60000, endsAt: now + (1 - p) * minutes * 60000 });
const PACE = [5.4, 5.1, 4.9, 5.3, 4.7, 4.6];

/** Believable data for any point from 0 to 1. */
export function sample<K extends KitId>(kit: K, p: number, now = Date.now()): KitStates[K] {
  const all: { [T in KitId]: () => KitStates[T] } = {
    food: () => ({ ...step(STEPS.food, p), eta: 34 * (1 - p) }),
    parcel: () => ({ ...step(STEPS.parcel, p), day: 'Fri' }),
    ride: () => ({ ...step(STEPS.ride, p), eta: 26 * (1 - p), plate: 'TN 38 CB 4120' }),
    flight: () => ({ ...step(STEPS.flight, p), eta: 175 * (1 - p), from: 'CJB', to: 'BLR', gate: '4' }),
    service: () => ({ ...step(STEPS.service, p), eta: 80 * (1 - p) }),
    workout: () => { const x = Math.min(0.9999, p) * 5; return { ...span(1.5, p >= 1 ? 1 : x % 1, now), set: p >= 1 ? 5 : Math.floor(x) + 1, sets: 5, exercise: 'Goblet squat' }; },
    parking: () => ({ ...span(120, p, now), zone: '14B' }),
    cooking: () => ({ ...span(18, p, now), dish: 'Sambar rice' }),
    focus: () => span(45, p, now),
    rental: () => ({ ...span(60, p, now), cost: `₹${Math.round(10 + p * 50)}` }),
    charging: () => ({ percent: 12 + p * 68, target: 80, eta: 42 * (1 - p) }),
    queue: () => ({ yours: 47, serving: 41 + Math.round(p * 6), minutesEach: 4 }),
    match: () => ({ home: 'Chennai', away: 'Goa', homeScore: p > 0.62 ? 2 : p > 0.2 ? 1 : 0, awayScore: p > 0.45 ? 1 : 0, minute: Math.round(p * 90) }),
    run: () => ({ km: p * 6, goalKm: 6, pace: '4:58', splits: PACE.slice(0, Math.floor(p * 6)) }),
    upload: () => ({ doneMb: p * 28, totalMb: 28, name: 'Kollur-temple.mov' }),
    transfer: () => ({ ...step(STEPS.transfer, p), amount: '₹2,400', to: 'Meera' }),
    transit: () => ({ ...step(STEPS.transit, p), eta: 32 * (1 - p), line: '12B', stop: 'Gandhipuram' }),
    event: () => ({ ...span(4 * 24 * 60, p, now), title: 'Indie night', place: 'Doors at 7 PM' }),
    medicine: () => { const taken = Math.floor(p * 3 + 1e-6); return { taken, doses: 3, name: 'Vitamin D', next: ['9 AM', '2 PM', '8 PM'][taken], due: p < 1 && (p * 3) % 1 > 0.7 }; },
    water: () => ({ ml: Math.round((p * 2500) / 50) * 50, goalMl: 2500 }),
    savings: () => ({ saved: 40000 * p, goal: 40000, name: 'Goa trip', left: `₹${Math.round(40000 * (1 - p)).toLocaleString('en-IN')}` }),
  };
  return (all[kit] as () => KitStates[K])();
}

/** The component behind each kit, for the code we show. */
export const NAMES: Record<KitId, string> = {
  food: 'FoodOrder', parcel: 'Parcel', ride: 'Ride', flight: 'Flight', service: 'HomeService',
  workout: 'Workout', parking: 'Parking', cooking: 'Cooking', focus: 'Focus', rental: 'BikeRental',
  charging: 'Charging', queue: 'QueueToken', match: 'MatchScore', run: 'RunTracker', upload: 'Upload',
  transfer: 'Transfer', transit: 'Transit', event: 'EventCountdown', medicine: 'Medicine', water: 'Water', savings: 'Savings',
};

/** What to try on each card. */
export const HINTS: Record<KitId, string> = {
  food: 'Knock on the door. Hold the bowl to pick it up, then throw it.',
  parcel: 'Hold the parcel and move it through the scanner to see what’s inside.',
  ride: 'Tap the car to flash its lights.',
  flight: 'Tap the plane for a loop the loop.',
  service: 'Tap the toolbox. Something jumps out.',
  workout: 'Hold the kettlebell, lift it, and drop it.',
  parking: 'Drag the dial to the right to add time.',
  cooking: 'Slide the ruler to change the timer. Tap the pot to let off steam.',
  focus: 'Hold the flame to pinch it out. Tap the wick to light it again.',
  rental: 'Flick the wheel sideways and let it spin.',
  charging: 'Drag the line to choose where charging stops. Tilt your phone to slosh it.',
  queue: 'Tap the people ahead of you. Sorry, everyone.',
  match: 'Hold the ball and throw it at the walls.',
  run: 'Slide along the hill to see each kilometre.',
  upload: 'Tap a tile to send a wave through the rest.',
  transfer: 'Tap the coin. It’s on a tightrope, and there’s no net.',
  transit: 'Tap the cord at the top to ring for your stop.',
  event: 'Tap the left curtain. Slide a finger to move the spotlights.',
  medicine: 'Hold the next pill until it pops out.',
  water: 'Tap the glass to pour another one.',
  savings: 'Tap the pig and a coin jumps out.',
};
