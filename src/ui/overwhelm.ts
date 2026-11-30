import type { PrefsData } from '../shared/prefs'

/** What the "Too much?" sheet can show about the screen behind it (set by the Focus lens). */
export interface OverwhelmContext {
  /** The one thing to focus on right now. */
  text: string
  /** Skip this step without marking it done. */
  skip?: () => void
}

let ctx: OverwhelmContext | null = null
const subs = new Set<() => void>()

export const overwhelmContext = {
  set(c: OverwhelmContext | null) {
    ctx = c
    subs.forEach((f) => f())
  },
  get: () => ctx,
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

type Keys = 'calm' | 'sounds' | 'plainLanguage' | 'easyRead' | 'stepSize'

/**
 * "Make everything simpler": a calm look, no sounds, simple words, one sentence per step.
 * Returns what to set and how to put things back exactly as they were.
 */
export function simplerPatch(current: Pick<PrefsData, Keys>): { patch: Pick<PrefsData, Keys>; undo: Pick<PrefsData, Keys> } {
  return {
    patch: { calm: true, sounds: false, plainLanguage: true, easyRead: true, stepSize: 1 },
    undo: { calm: current.calm, sounds: current.sounds, plainLanguage: current.plainLanguage, easyRead: current.easyRead, stepSize: current.stepSize },
  }
}
