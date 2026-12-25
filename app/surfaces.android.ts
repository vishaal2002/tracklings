import { startTracking, stopTracking } from '../outside';
import type { Moment } from '../src/core/types';

const ID = 'tracklings-demo';

export async function showSurfaces(m: Moment) {
  const r = await startTracking(ID, m, { deepLink: 'tracklings://' });
  return r === 'shown'
    ? { ok: true, message: 'Leave the app and look at your lock screen or notifications. Add the Tracklings widget to your home screen to see it there too.' }
    : r === 'failed'
    ? { ok: false, message: 'Android didn’t accept the notification. The widget was still updated.' }
    : { ok: false, message: 'Tracklings can’t show notifications yet. Turn them on in Settings, then try again.' };
}
export const stopSurfaces = () => stopTracking(ID);
