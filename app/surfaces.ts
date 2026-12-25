import type { Moment } from '../src/core/types';

export async function showSurfaces(_m: Moment) {
  return { ok: false, message: 'The live notification and widget run on Android. Open this app on an Android phone to try them.' };
}
export async function stopSurfaces() {}
