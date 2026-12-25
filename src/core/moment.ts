import { fieldFor } from './palette';
import type { KitId, KitStates, Look, Moment, Mood, Status } from './types';

export const STEPS = {
  food: ['accepted', 'cooking', 'on_the_way', 'nearby', 'delivered'],
  parcel: ['packed', 'shipped', 'in_city', 'out_for_delivery', 'delivered'],
  ride: ['matched', 'arriving', 'waiting', 'riding', 'arrived'],
  flight: ['check_in', 'boarding', 'in_air', 'landed'],
  service: ['booked', 'on_the_way', 'working', 'finished'],
  transfer: ['started', 'sent', 'processing', 'received'],
  transit: ['on_the_way', 'at_stop', 'on_board', 'next_stop', 'arrived'],
} as const;

/** Kits that count down by themselves. */
export const TIMED: ReadonlySet<KitId> = new Set(['workout', 'parking', 'cooking', 'focus', 'rental', 'event']);

type SteppedKit = keyof typeof STEPS;

const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const whole = (n: number) => String(Math.max(0, Math.round(n)));

/** 75 minutes reads as "1 h 15", not "75". */
function minutes(n: number): { value: string; unit: string } {
  const m = Math.max(1, Math.ceil(n));
  if (m < 60) return { value: String(m), unit: 'min' };
  const rest = m % 60;
  return { value: `${Math.floor(m / 60)}:${String(rest).padStart(2, '0')}`, unit: 'hr' };
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

const STEP_COPY: Record<SteppedKit, Record<string, [headline: string, detail: string, mood: Mood]>> = {
  food: {
    accepted: ['Order accepted', 'The kitchen has your order', 'calm'],
    cooking: ['In the kitchen', 'Being cooked now', 'busy'],
    on_the_way: ['On the way', 'Your rider has the food', 'busy'],
    nearby: ['Around the corner', 'Head to the door', 'alert'],
    delivered: ['Delivered', 'Eat it while it’s hot', 'happy'],
  },
  parcel: {
    packed: ['Packed', 'Waiting for pickup', 'calm'],
    shipped: ['Shipped', 'Travelling to your city', 'busy'],
    in_city: ['In your city', 'At the local depot', 'busy'],
    out_for_delivery: ['Out for delivery', 'Someone should be home', 'alert'],
    delivered: ['Delivered', 'Check your door', 'happy'],
  },
  ride: {
    matched: ['Driver found', 'Finishing a trip nearby', 'calm'],
    arriving: ['Driver on the way', 'Meet at your pickup point', 'busy'],
    waiting: ['Your ride is here', 'Look for the plate', 'alert'],
    riding: ['On the trip', 'Sit back', 'busy'],
    arrived: ['You’ve arrived', 'Check for your phone and keys', 'happy'],
  },
  flight: {
    check_in: ['Check-in open', 'Have your ID ready', 'calm'],
    boarding: ['Boarding now', 'Go to your gate', 'alert'],
    in_air: ['In the air', 'Seat belts on', 'busy'],
    landed: ['Landed', 'Welcome', 'happy'],
  },
  service: {
    booked: ['Visit booked', 'You’ll see them set off here', 'calm'],
    on_the_way: ['Technician on the way', 'Keep the area clear', 'busy'],
    working: ['Work in progress', 'They’ll show you when it’s done', 'busy'],
    finished: ['All fixed', 'Check it before they leave', 'happy'],
  },
  transfer: {
    started: ['Transfer started', 'Checking the details', 'calm'],
    sent: ['Money sent', 'On its way to the bank', 'busy'],
    processing: ['With the bank', 'They’re adding it to the account', 'busy'],
    received: ['Money received', 'It’s in the account', 'happy'],
  },
  transit: {
    on_the_way: ['On the way', 'Head to your stop', 'busy'],
    at_stop: ['At your stop', 'Get on now', 'alert'],
    on_board: ['On board', 'Sit back', 'busy'],
    next_stop: ['Yours is next', 'Collect your things', 'alert'],
    arrived: ['You’re here', 'Check you have everything', 'happy'],
  },
};

const NOUN: Record<KitId, string> = {
  food: 'Order', parcel: 'Parcel', ride: 'Ride', flight: 'Flight', service: 'Visit',
  workout: 'Workout', parking: 'Parking', cooking: 'Timer', focus: 'Session', rental: 'Rental',
  charging: 'Charging', queue: 'Token', match: 'Match', run: 'Run', upload: 'Upload',
  transfer: 'Transfer', transit: 'Trip', event: 'Event', medicine: 'Reminders', water: 'Water goal', savings: 'Saving',
};

/**
 * Defaults for kits that stop early. They only say what is certain: no refunds,
 * charges or guarantees, because Tracklings can't know them. Use `note` for those.
 */
const RECOVERY: Record<KitId, [cancelled: string, failed: string]> = {
  food: ['Nothing more will arrive', 'Contact the restaurant'],
  parcel: ['This parcel won’t arrive', 'Pick a new delivery day'],
  ride: ['No driver is coming', 'Book another driver'],
  flight: ['Contact your airline', 'Ask at the airline desk'],
  service: ['No one is coming today', 'Pick a new visit time'],
  workout: ['This workout has ended', 'Start the set again'],
  parking: ['This session has ended', 'Try paying again'],
  cooking: ['The timer was stopped', 'Check the pan, then restart'],
  focus: ['You ended it early', 'Start a new session'],
  rental: ['This rental has ended', 'Lock the bike and try again'],
  charging: ['Unplug the car', 'Unplug, then plug in again'],
  queue: ['Take a new token to rejoin', 'Show your token at the desk'],
  match: ['Check for a new date', 'Scores aren’t updating'],
  run: ['This run has ended', 'Step outside to find GPS'],
  upload: ['The file wasn’t uploaded', 'Check your connection and retry'],
  transfer: ['This transfer was stopped', 'Check with your bank'],
  transit: ['Look for another way there', 'Live times aren’t updating'],
  event: ['Check for a new date', 'Ask the organiser'],
  medicine: ['You won’t be reminded', 'That dose wasn’t saved'],
  water: ['Today isn’t being counted', 'That glass wasn’t saved'],
  savings: ['Nothing more will be added', 'The last deposit didn’t go in'],
};

type Draft = Omit<Moment, 'kit' | 'status' | 'chip' | 'spoken'> & { done?: boolean; chip?: string };

function stepped(kit: SteppedKit, s: KitStates[SteppedKit]): Draft {
  const steps = STEPS[kit] as readonly string[];
  const i = Math.max(0, steps.indexOf(s.step));
  const last = steps.length - 1;
  const [headline, detail, mood] = STEP_COPY[kit][steps[i]!]!;
  const done = i === last;
  const t = s.eta != null && !done ? minutes(s.eta) : { value: '', unit: '' };
  return { headline, detail, mood, progress: clamp((i + (done ? 0 : clamp(s.within ?? 0) * 0.98)) / last), ...t, stops: steps.length, done };
}

function timed(s: { startedAt: number; endsAt: number }, now: number) {
  const total = Math.max(1, s.endsAt - s.startedAt);
  const left = s.endsAt - now;
  const progress = clamp((now - s.startedAt) / total);
  return { left, progress, done: left <= 0, soon: left / total < 0.15, value: left > 0 ? clock(left) : '', unit: left > 0 ? 'left' : '', endsAt: s.endsAt };
}

function draft<K extends KitId>(kit: K, state: KitStates[K], now: number): Draft {
  switch (kit as KitId) {
    case 'food': case 'service':
      return stepped(kit as SteppedKit, state as KitStates['food']);
    case 'parcel': {
      const s = state as KitStates['parcel'];
      const d = stepped('parcel', s);
      return s.day && !d.done && s.eta == null ? { ...d, value: s.day, unit: '' } : d;
    }
    case 'ride': {
      const s = state as KitStates['ride'];
      const d = stepped('ride', s);
      return s.plate && (s.step === 'arriving' || s.step === 'waiting') ? { ...d, detail: `Look for ${s.plate}` } : d;
    }
    case 'flight': {
      const s = state as KitStates['flight'];
      const d = stepped('flight', s);
      if (s.step === 'boarding' && s.gate) return { ...d, detail: `${s.from} to ${s.to}`, value: s.gate, unit: 'gate' };
      return { ...d, detail: s.step === 'in_air' ? `${s.from} to ${s.to}` : d.detail };
    }
    case 'transfer': {
      const s = state as KitStates['transfer'];
      const d = stepped('transfer', s);
      // A cut-off amount would be a wrong amount, so the chip names the step instead.
      const chip = { started: 'Started', sent: 'Sent', processing: 'At bank', received: 'Done' }[s.step];
      return { ...d, detail: s.to ? (d.done ? `${s.to} has it` : `To ${s.to}`) : d.detail, value: s.amount, unit: '', chip };
    }
    case 'transit': {
      const s = state as KitStates['transit'];
      const d = stepped('transit', s);
      const headline = s.line && s.step === 'on_the_way' ? `${s.line} is on the way` : s.line && s.step === 'at_stop' ? `${s.line} is here` : d.headline;
      return { ...d, headline, detail: s.stop && (s.step === 'on_board' || s.step === 'next_stop') ? `Get off at ${s.stop}` : d.detail };
    }
    case 'event': {
      const s = state as KitStates['event'];
      const { endsAt, ...t } = timed(s, now);
      const days = t.left / 86400000, soon = t.left < 900000;
      const base = { headline: t.done ? 'It’s starting' : soon ? 'Starting soon' : s.title, detail: soon && !t.done ? s.title : s.place ?? (t.done ? s.title : 'You’re going'), mood: (t.done ? 'happy' : soon ? 'alert' : 'calm') as Mood };
      // Past a day, seconds are noise. Count days, and leave the system clock out of it.
      if (days >= 1) { const n = Math.ceil(days); return { ...t, ...base, value: String(n), unit: n === 1 ? 'day' : 'days', chip: `${n} ${n === 1 ? 'day' : 'days'}` }; }
      return { ...t, ...base, endsAt };
    }
    case 'medicine': {
      const s = state as KitStates['medicine'];
      const doses = Math.max(1, Math.round(s.doses)), taken = Math.min(doses, Math.max(0, Math.round(s.taken))), left = doses - taken;
      const done = left === 0;
      return { headline: done ? 'All taken' : s.due ? 'Time for your dose' : s.next ? `Next at ${s.next}` : 'Today’s medicine', detail: s.name ?? (done ? 'That was the last one today' : `${left} left today`), value: `${taken}/${doses}`, unit: 'taken', progress: clamp(taken / doses), mood: done ? 'happy' : s.due ? 'alert' : 'calm', done, chip: s.due && !done ? 'Now' : `${taken}/${doses}` };
    }
    case 'water': {
      const s = state as KitStates['water'];
      const p = clamp(s.ml / Math.max(1, s.goalMl)), done = p >= 1;
      const glasses = Math.ceil(Math.max(0, s.goalMl - s.ml) / Math.max(1, s.glassMl ?? 250));
      return { headline: done ? 'Goal reached' : p >= 0.75 ? 'Nearly there' : p >= 0.5 ? 'Over halfway' : 'Keep sipping', detail: done ? 'That’s today’s water done' : `${glasses} ${glasses === 1 ? 'glass' : 'glasses'} to go`, value: (Math.max(0, Number.isFinite(s.ml) ? s.ml : 0) / 1000).toFixed(1), unit: 'litres', progress: p, mood: done ? 'happy' : p < 0.25 ? 'worried' : 'busy', done, chip: `${whole(p * 100)}%` };
    }
    case 'savings': {
      const s = state as KitStates['savings'];
      const p = clamp(s.saved / Math.max(0.01, s.goal)), done = p >= 1;
      return { headline: done ? 'You saved it' : p >= 0.85 ? 'So close' : s.name ?? 'Saving up', detail: done ? s.name ?? 'Goal reached' : s.left ? `${s.left} to go` : 'Growing bit by bit', value: whole(Math.floor(p * 100)), unit: '%', progress: p, mood: done ? 'happy' : p >= 0.85 ? 'alert' : 'busy', done };
    }
    case 'workout': {
      const s = state as KitStates['workout'];
      const t = timed(s, now);
      const finished = t.done && s.set >= s.sets;
      return { ...t, done: finished, headline: finished ? 'Workout done' : t.done ? 'Rest is over' : s.exercise ?? 'Resting', detail: finished ? `${s.sets} sets finished` : `Set ${s.set} of ${s.sets}`, mood: finished ? 'happy' : t.soon || t.done ? 'alert' : 'busy' };
    }
    case 'parking': {
      const s = state as KitStates['parking'];
      const t = timed(s, now);
      return { ...t, done: false, headline: t.done ? 'Time’s up' : t.soon ? 'Head back soon' : 'Parked', detail: t.done ? 'Move the car or add time' : s.zone ? `Zone ${s.zone}` : 'Paid parking', mood: t.done ? 'worried' : t.soon ? 'alert' : 'calm' };
    }
    case 'cooking': {
      const s = state as KitStates['cooking'];
      const t = timed(s, now);
      return { ...t, headline: t.done ? 'It’s ready' : s.dish ?? 'On the stove', detail: t.done ? 'Turn off the heat' : t.soon ? 'Almost there' : 'Leave the lid on', mood: t.done ? 'happy' : t.soon ? 'alert' : 'busy' };
    }
    case 'focus': {
      const t = timed(state as KitStates['focus'], now);
      return { ...t, headline: t.done ? 'Session done' : 'Focusing', detail: t.done ? 'Take a proper break' : t.soon ? 'Finish the thought' : 'Phone down', mood: t.done ? 'happy' : 'calm' };
    }
    case 'rental': {
      const s = state as KitStates['rental'];
      const t = timed(s, now);
      return { ...t, done: false, headline: t.done ? 'Time’s up' : t.soon ? 'Find a dock' : 'Bike unlocked', detail: t.done ? 'Extra time may cost more' : `${s.cost} so far`, mood: t.done ? 'worried' : t.soon ? 'alert' : 'busy' };
    }
    case 'charging': {
      const s = state as KitStates['charging'];
      const target = s.target ?? 100;
      const done = s.percent >= target;
      const t = s.eta != null ? minutes(s.eta) : null;
      return { headline: done ? 'Ready to go' : 'Charging', detail: done ? 'Unplug to free the bay' : t ? `${t.value} ${t.unit} to ${target}%` : s.kw ? `Adding ${s.kw} kW` : `Charging to ${target}%`, value: whole(s.percent), unit: '%', progress: clamp(s.percent / 100), mood: done ? 'happy' : s.percent < 20 ? 'worried' : 'busy', done };
    }
    case 'queue': {
      const s = state as KitStates['queue'];
      const ahead = Math.max(0, s.yours - s.serving);
      const mins = s.minutesEach && ahead > 1 ? minutes(ahead * s.minutesEach) : null;
      return { headline: ahead === 0 ? 'It’s your turn' : ahead === 1 ? 'You’re next' : `${ahead} ahead of you`, detail: ahead === 0 ? 'Go to the counter' : mins ? `About ${mins.value} ${mins.unit}` : `Now serving ${s.serving}`, value: String(s.yours), unit: 'token', progress: clamp(1 - ahead / 8), mood: ahead === 0 ? 'happy' : ahead <= 2 ? 'alert' : 'calm', chip: ahead === 0 ? 'Go' : `${ahead} left` };
    }
    case 'match': {
      const s = state as KitStates['match'];
      const length = s.length ?? 90;
      const lead = s.homeScore === s.awayScore ? 'All square' : `${s.homeScore > s.awayScore ? s.home : s.away} lead`;
      const over = s.minute >= length;
      return { headline: `${s.home} against ${s.away}`, detail: over ? lead.replace('lead', 'win').replace('All square', 'Ends level') : lead, value: `${s.homeScore}–${s.awayScore}`, unit: over ? 'final' : `${s.minute} min`, progress: clamp(s.minute / length), mood: over ? 'happy' : s.minute > length * 0.85 ? 'alert' : 'busy', done: over };
    }
    case 'run': {
      const s = state as KitStates['run'];
      const done = s.km >= s.goalKm;
      const left = s.goalKm - s.km;
      return { headline: done ? 'Goal reached' : left < 1 ? 'Last kilometre' : 'Running', detail: `${s.pace} per km`, value: s.km.toFixed(1), unit: 'km', progress: clamp(s.km / Math.max(0.1, s.goalKm)), mood: done ? 'happy' : left < 1 ? 'alert' : 'busy', done };
    }
    case 'upload': default: {
      const s = state as KitStates['upload'];
      const p = clamp(s.doneMb / Math.max(0.01, s.totalMb));
      const done = p >= 1;
      return { headline: done ? 'Uploaded' : 'Uploading', detail: s.name ?? `${whole(s.doneMb)} of ${whole(s.totalMb)} MB`, value: whole(Math.floor(p * 100)), unit: '%', progress: p, mood: done ? 'happy' : 'busy', done };
    }
  }
}

/**
 * Turns your state into one Moment. Pure, so a server can call it too:
 * the push you send and the card on screen can never disagree.
 */
export function toMoment<K extends KitId>(kit: K, state: KitStates[K], now: number = Date.now(), { colors, scheme, words }: Look = {}): Moment {
  const { done, chip, ...d } = draft(kit, state, now);
  const asked = state.status ?? 'live';
  // Finishing wins over "late" and "offline", but never over "cancelled" or "failed".
  const status: Status = asked === 'cancelled' || asked === 'failed' ? asked : done || asked === 'done' ? 'done' : asked;
  const m = { ...d };
  if (state.note) m.detail = state.note;

  if (status === 'done') { m.mood = 'happy'; if (m.unit === 'left') { m.value = ''; m.unit = ''; } }
  if (status === 'late') { m.mood = 'worried'; if (!state.note) m.detail = 'Running late'; }
  if (status === 'paused') { m.mood = 'calm'; m.headline = `${NOUN[kit]} paused`; delete m.endsAt; }
  if (status === 'offline') { m.mood = 'worried'; m.detail = 'No signal, showing the last update'; }
  if (status === 'cancelled' || status === 'failed') {
    m.mood = 'out';
    m.headline = status === 'cancelled' ? `${NOUN[kit]} cancelled` : `${NOUN[kit]} failed`;
    m.detail = state.note ?? RECOVERY[kit][status === 'cancelled' ? 0 : 1];
    m.value = ''; m.unit = '';
    delete m.endsAt;
  }

  const shortFor = () => chip ?? (m.unit === 'min' ? `${m.value} min` : m.unit === '%' ? `${m.value}%` : m.value || 'Now');
  let short = status === 'done' ? 'Done' : status === 'cancelled' || status === 'failed' ? 'Stopped' : shortFor();
  if (words) {
    const own = words({ kit, status, headline: m.headline, detail: m.detail, value: m.value, unit: m.unit, chip: short }, state);
    for (const k of ['headline', 'detail', 'value', 'unit'] as const) if (own?.[k] != null) m[k] = own[k];
    if (own?.chip != null) short = own.chip;
  }
  const number = [m.value, m.unit].filter(Boolean).join(' ');
  return {
    kit, status, ...m,
    chip: short.slice(0, 7),
    ...(colors || scheme === 'dark' ? { paint: fieldFor(kit, status, { colors, scheme }) } : null),
    spoken: [m.headline, number, m.detail].filter(Boolean).join('. ') + '.',
  };
}
