import * as Notifications from 'expo-notifications';
import {
  hasAndroidNotificationPermission, requestAndroidNotificationPermission,
  stopAndroidOngoingNotification, updateAndroidDynamicWidget, upsertAndroidOngoingNotification,
} from '@use-voltra/android-client';
import { paintOf } from '../src/core/palette';
import type { Moment } from '../src/core/types';
import { MomentNotification } from './notification';

const CHANNEL = 'tracklings_live';
export const WIDGET_ID = 'tracklings_widget';
let channelReady = false;

/**
 * Shows the moment as a live notification and in the home screen widget.
 * Call it again with each new moment: it updates in place.
 */
export async function startTracking(id: string, m: Moment, options: { deepLink?: string } = {}): Promise<'shown' | 'no-permission' | 'failed'> {
  // The widget needs no permission, so it updates even when notifications are off.
  await updateAndroidDynamicWidget(WIDGET_ID, { moment: m });
  if (!(await hasAndroidNotificationPermission()) && !(await requestAndroidNotificationPermission())) return 'no-permission';
  if (!channelReady) {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Live tracking', importance: Notifications.AndroidImportance.DEFAULT, sound: null });
    channelReady = true;
  }
  const r = await upsertAndroidOngoingNotification(MomentNotification({ m }), {
    notificationId: id, channelId: CHANNEL, deepLinkUrl: options.deepLink,
    requestPromotedOngoing: true, category: 'progress', color: paintOf(m).soft,
  });
  return r.ok ? 'shown' : 'failed';
}

/** Clears the notification and returns the widget to its resting state. */
export async function stopTracking(id: string): Promise<void> {
  await stopAndroidOngoingNotification(id);
  await updateAndroidDynamicWidget(WIDGET_ID, {});
}
