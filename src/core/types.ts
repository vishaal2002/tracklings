/** The 21 things Tracklings can track. */
export type KitId =
  | 'food' | 'parcel' | 'ride' | 'flight' | 'service'
  | 'workout' | 'parking' | 'cooking' | 'focus' | 'rental'
  | 'charging' | 'queue' | 'match' | 'run' | 'upload'
  | 'transfer' | 'transit' | 'event' | 'medicine' | 'water' | 'savings';

/** What can go wrong (or finish) in any kit. Leave it out while things are normal. */
export type Status = 'live' | 'late' | 'offline' | 'paused' | 'cancelled' | 'failed' | 'done';

export type Mood = 'calm' | 'busy' | 'alert' | 'happy' | 'worried' | 'out';

type Base = {
  status?: Status;
  /** Replaces the second line of text, for example with the courier's name. */
  note?: string;
};

export type FoodStep = 'accepted' | 'cooking' | 'on_the_way' | 'nearby' | 'delivered';
export type ParcelStep = 'packed' | 'shipped' | 'in_city' | 'out_for_delivery' | 'delivered';
export type RideStep = 'matched' | 'arriving' | 'waiting' | 'riding' | 'arrived';
export type FlightStep = 'check_in' | 'boarding' | 'in_air' | 'landed';
export type ServiceStep = 'booked' | 'on_the_way' | 'working' | 'finished';
export type TransferStep = 'started' | 'sent' | 'processing' | 'received';
export type TransitStep = 'on_the_way' | 'at_stop' | 'on_board' | 'next_stop' | 'arrived';

/** `within` (0 to 1) moves the character between this step and the next. */
type Stepped<S> = Base & { step: S; within?: number; /** Minutes left. */ eta?: number };
/** Epoch milliseconds, so every surface can count by itself without updates. */
type Timed = Base & { startedAt: number; endsAt: number };

export type KitStates = {
  food: Stepped<FoodStep>;
  parcel: Stepped<ParcelStep> & { day?: string };
  ride: Stepped<RideStep> & { plate?: string };
  flight: Stepped<FlightStep> & { from: string; to: string; gate?: string };
  service: Stepped<ServiceStep>;
  workout: Timed & { set: number; sets: number; exercise?: string };
  parking: Timed & { zone?: string };
  cooking: Timed & { dish?: string };
  focus: Timed;
  rental: Timed & { cost: string };
  charging: Base & { percent: number; target?: number; kw?: number; eta?: number };
  queue: Base & { yours: number; serving: number; minutesEach?: number };
  match: Base & { home: string; away: string; homeScore: number; awayScore: number; minute: number; length?: number };
  run: Base & { km: number; goalKm: number; pace: string; splits?: number[] };
  upload: Base & { doneMb: number; totalMb: number; name?: string };
  /** `amount` is already formatted, for example "₹2,400". */
  transfer: Stepped<TransferStep> & { amount: string; to?: string };
  /** Bus, train or metro. `line` is what's on the front, such as "12B". */
  transit: Stepped<TransitStep> & { line?: string; stop?: string };
  /** `startedAt` is when you began counting down, `endsAt` is when it begins. */
  event: Timed & { title: string; place?: string };
  /** `next` is already formatted, for example "8 PM". Set `due` when it's time. */
  medicine: Base & { taken: number; doses: number; name?: string; next?: string; due?: boolean };
  water: Base & { ml: number; goalMl: number; glassMl?: number };
  /** `left` is already formatted, for example "₹21,600". */
  savings: Base & { saved: number; goal: number; name?: string; left?: string };
};

/**
 * The colours of one card. `ink` draws objects and text on `field`, `soft` is the
 * quieter scenery and `prop` is the character. `text` and `face` fall back to `ink`,
 * and `shade` is the character's darker side.
 */
export type Field = { field: string; ink: string; soft: string; prop: string; text?: string; face?: string; shade?: string };
export type Scheme = 'light' | 'dark';

/** Change the wording, or translate it. Return only the parts you want to replace. */
export type Words = (m: Pick<Moment, 'kit' | 'status' | 'headline' | 'detail' | 'value' | 'unit'> & { chip: string }, state: KitStates[KitId]) => Partial<Pick<Moment, 'headline' | 'detail' | 'value' | 'unit' | 'chip'>> | undefined;

/** What you can change about a moment. It travels with it to the notification and widget. */
export type Look = { colors?: Partial<Field>; scheme?: Scheme; words?: Words };

/** One plain, serialisable picture of the moment. Every surface draws from this and nothing else. */
export type Moment = {
  kit: KitId;
  status: Status;
  mood: Mood;
  /** 0 to 1. */
  progress: number;
  headline: string;
  detail: string;
  /** The one number people look for. */
  value: string;
  unit: string;
  /** Seven characters or fewer, for the Android status bar chip. */
  chip: string;
  /** Full sentence for screen readers. */
  spoken: string;
  /** Step kits only: how many stops the track has. */
  stops?: number;
  /** Time kits only: the system clock counts to this without updates. */
  endsAt?: number;
  /** Only when you changed the colours, so every surface wears the same ones. */
  paint?: Field;
};
