import { usePrefs } from './prefs'

/** Vibration patterns. No-ops where unsupported (e.g. iOS Safari) or when the student turned vibration off. */
const buzz = (p: number | number[]) => {
  if (!usePrefs.getState().haptics) return
  try {
    navigator.vibrate?.(p)
  } catch {
    /* unsupported */
  }
}

export const haptic = {
  tap: () => buzz(15),
  success: () => buzz([30, 40, 30]),
  gentle: () => buzz([60]),
  alert: () => buzz([200, 100, 200]),
  capture: () => buzz([20, 30, 60]),
}
