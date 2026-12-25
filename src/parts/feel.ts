import * as Haptics from 'expo-haptics';

/** One haptic for one physical event. Never per frame, and never the only feedback. */
const quiet = () => {};
export const feel = {
  /** Off switch, set by `<TracklingsTheme haptics={false}>`. */
  on: true,
  tick: () => { if (feel.on) Haptics.selectionAsync().catch(quiet); },
  pickUp: () => { if (feel.on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet); },
  land: (hard: boolean) => { if (feel.on) Haptics.impactAsync(hard ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Soft).catch(quiet); },
  done: () => { if (feel.on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet); },
};
