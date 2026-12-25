import { createElement } from 'react';
import { TracklingsCard, type CardOptions } from './Card';
import type { KitId, KitStates } from './core/types';

function kit<K extends KitId>(id: K, name: string) {
  type Props = KitStates[K] & CardOptions;
  const Kit = ({ size, onPress, action, visible, style, testID, onAddTime, onSetTarget, onPause, onLog, scheme, fonts, radius, words, colors, art, ...state }: Props) =>
    createElement(TracklingsCard<K>, { kit: id, state: state as unknown as KitStates[K], size, onPress, action, visible, style, testID, onAddTime, onSetTarget, onPause, onLog, scheme, fonts, radius, words, colors, art });
  Kit.displayName = name;
  return Kit;
}

export const FoodOrder = kit('food', 'FoodOrder');
export const Parcel = kit('parcel', 'Parcel');
export const Ride = kit('ride', 'Ride');
export const Flight = kit('flight', 'Flight');
export const HomeService = kit('service', 'HomeService');
export const Workout = kit('workout', 'Workout');
export const Parking = kit('parking', 'Parking');
export const Cooking = kit('cooking', 'Cooking');
export const Focus = kit('focus', 'Focus');
export const BikeRental = kit('rental', 'BikeRental');
export const Charging = kit('charging', 'Charging');
export const QueueToken = kit('queue', 'QueueToken');
export const MatchScore = kit('match', 'MatchScore');
export const RunTracker = kit('run', 'RunTracker');
export const Upload = kit('upload', 'Upload');
export const Transfer = kit('transfer', 'Transfer');
export const Transit = kit('transit', 'Transit');
export const EventCountdown = kit('event', 'EventCountdown');
export const Medicine = kit('medicine', 'Medicine');
export const Water = kit('water', 'Water');
export const Savings = kit('savings', 'Savings');

export { TracklingsCard, type CardOptions } from './Card';
export { TracklingsDeck } from './Deck';
export { TracklingsDepth, type Handlers } from './parts/stage';
export { Character } from './character/Character';
export { toMoment, STEPS } from './core/moment';
export { FIELDS, paint } from './core/palette';
export { TracklingsTheme, type KitStyling, type Styling, type Theme } from './theme';
export type { Art, Shape, Tone as ArtTone } from './character/art';
export type * from './core/types';
export * from './everyday';
export * from './liquid';
export * from './chain';
