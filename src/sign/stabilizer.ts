/**
 * Turns a noisy stream of per-frame predictions into deliberate key presses.
 * Idea and lock behaviour from the upstream project's sentenceBuilder.js; hold time is configurable and much
 * shorter here (upstream needs ~3 s, which is tiring for students with motor differences).
 */
export interface Prediction {
  label: string
  confidence: number
}

export interface StabilizerState {
  /** Sign currently being held (null when no hand / low confidence). */
  label: string | null
  /** 0..1 progress toward committing the held sign. */
  progress: number
  /** Set on the frame a sign is committed. */
  committed: string | null
}

export interface StabilizerOptions {
  /** Consecutive matching frames required (frames run at roughly 8-10 per second). */
  hold?: number
  minConfidence?: number
}

export class SignStabilizer {
  private candidate: string | null = null
  private count = 0
  private locked = false
  private hold: number
  private minConfidence: number

  constructor(opts: StabilizerOptions = {}) {
    this.hold = opts.hold ?? 8
    this.minConfidence = opts.minConfidence ?? 0.6
  }

  push(p: Prediction | null): StabilizerState {
    if (!p || p.confidence < this.minConfidence) {
      // Hand gone or unsure: reset, and unlock so the same sign can be made again.
      this.candidate = null
      this.count = 0
      this.locked = false
      return { label: null, progress: 0, committed: null }
    }
    if (p.label === this.candidate) {
      this.count++
    } else {
      this.candidate = p.label
      this.count = 1
      this.locked = false
    }
    let committed: string | null = null
    if (this.count >= this.hold && !this.locked) {
      this.locked = true
      committed = this.candidate
    }
    return { label: this.candidate, progress: this.locked ? 1 : Math.min(1, this.count / this.hold), committed }
  }

  reset() {
    this.candidate = null
    this.count = 0
    this.locked = false
  }
}

const HOLD_FRAMES = { quick: 5, normal: 8, slow: 12 } as const
const CONFIDENCE = { relaxed: 0.45, balanced: 0.6, strict: 0.75 } as const

/**
 * Turn the two sign settings into thresholds. "Hold" is how many frames (about 9 per second) a sign must stay steady.
 * When recognition is restricted to a few letters (the quiz), the model only has to pick among those, so it can be less strict.
 */
export function signTuning(
  speed: keyof typeof HOLD_FRAMES,
  sensitivity: keyof typeof CONFIDENCE,
  restricted: boolean,
): { hold: number; minConfidence: number } {
  const base = CONFIDENCE[sensitivity]
  return { hold: HOLD_FRAMES[speed], minConfidence: restricted ? Math.max(0.3, +(base - 0.2).toFixed(2)) : base }
}

/** Apply a committed sign to running text: letters append, "space" adds one space, "del" removes a character. */
export function applySign(text: string, label: string): string {
  if (label === 'space') return text.length && !text.endsWith(' ') ? text + ' ' : text
  if (label === 'del') return text.slice(0, -1)
  return text + label
}
