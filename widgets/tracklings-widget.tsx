import { VoltraAndroid, type WidgetEnvironment } from '@use-voltra/android';
import { imageFor } from '../outside/notification';
import { paintOf } from '../src/core/palette';
import type { Moment } from '../src/core/types';

/** Renders on the phone from the same Moment as the card. Android redraws widgets rarely, so time kits show when they end. */
export default function TracklingsWidget({ moment: m }: { moment?: Moment } = {}, env: WidgetEnvironment = {} as WidgetEnvironment) {
  const [width = 180, height = 110] = String(env.widgetFamily ?? '180x110').split('x').map((n) => Number(n) || undefined);
  const tall = height >= 150, wide = width >= 230;
  if (!m) {
    return (
      <VoltraAndroid.Column style={{ width: '100%', height: '100%', padding: 18, backgroundColor: '#DDE2F1' }} verticalAlignment="center-vertically">
        <VoltraAndroid.Text style={{ color: '#1A2140', fontSize: 20, fontWeight: '700' }}>Nothing to track</VoltraAndroid.Text>
        <VoltraAndroid.Text style={{ color: '#1A2140', fontSize: 14 }}>Your next order or trip shows up here</VoltraAndroid.Text>
      </VoltraAndroid.Column>
    );
  }
  const f = paintOf(m), ink = f.text ?? f.ink;
  const ends = m.endsAt && m.status !== 'done'
    ? new Date(m.endsAt).toLocaleTimeString(env.locale, { hour: 'numeric', minute: '2-digit', hourCycle: env.hourCycle, timeZone: env.timeZone })
    : null;
  // An event starts at its time. Everything else runs until it.
  const number = ends ? (m.kit === 'event' ? ends : `Until ${ends}`) : [m.value, m.unit].filter(Boolean).join(m.unit === '%' ? '' : ' ');
  const size = tall ? 92 : 56, big = number.length > 9 || !wide ? 22 : 34;
  const stops = m.stops ? m.stops - 1 : 0;
  // A clock's bar would be wrong a minute later, so only things that send updates get one.
  const track = !tall || ends || m.mood === 'out' ? null : stops > 1 ? (
    <VoltraAndroid.Row style={{ width: '100%' }}>
      {Array.from({ length: stops }, (_, i) => (
        <VoltraAndroid.Column key={i} style={{ flex: 1, paddingRight: i < stops - 1 ? 4 : 0 }}>
          <VoltraAndroid.LinearProgressIndicator progress={Math.min(1, Math.max(0, m.progress * stops - i))} color={ink} backgroundColor={f.soft} style={{ width: '100%', height: 8 }} />
        </VoltraAndroid.Column>
      ))}
    </VoltraAndroid.Row>
  ) : <VoltraAndroid.LinearProgressIndicator progress={m.progress} color={ink} backgroundColor={f.soft} style={{ width: '100%', height: 8 }} />;
  return (
    <VoltraAndroid.Column style={{ width: '100%', height: '100%', padding: tall ? 18 : 14, backgroundColor: f.field }}>
      <VoltraAndroid.Row style={{ width: '100%' }} verticalAlignment="center-vertically">
        <VoltraAndroid.Column style={{ flex: 1 }}>
          {number ? <VoltraAndroid.Text style={{ color: ink, fontSize: big, fontWeight: '700' }}>{number}</VoltraAndroid.Text> : null}
          {tall ? null : <VoltraAndroid.Text style={{ color: ink, fontSize: 15, fontWeight: '700', numberOfLines: 1 }}>{m.headline}</VoltraAndroid.Text>}
        </VoltraAndroid.Column>
        <VoltraAndroid.Image source={imageFor(m)} style={{ width: size, height: size }} contentDescription={m.spoken} />
      </VoltraAndroid.Row>
      <VoltraAndroid.Spacer style={{ flex: 1 }} />
      {tall ? <VoltraAndroid.Text style={{ color: ink, fontSize: 18, fontWeight: '700', numberOfLines: 1 }}>{m.headline}</VoltraAndroid.Text> : null}
      <VoltraAndroid.Text style={{ color: ink, fontSize: 14, numberOfLines: 1 }}>{m.detail}</VoltraAndroid.Text>
      {track ? <VoltraAndroid.Spacer style={{ height: 10 }} /> : null}
      {track}
    </VoltraAndroid.Column>
  );
}
