/** Small Web Audio toolkit: beeps, rising-pitch guidance tone, and stereo-panned node tones. */
let ctx: AudioContext | null = null
let muted = false

/** Calm mode silences every chime and tone. */
export function setEarconsMuted(value: boolean) {
  muted = value
}

function ac(): AudioContext | null {
  try {
    ctx ??= new (window.AudioContext ?? (window as any).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

export interface ToneOpts {
  freq: number
  duration?: number // seconds
  pan?: number // -1 (left) .. 1 (right)
  gain?: number
  type?: OscillatorType
  delay?: number
}

export function tone({ freq, duration = 0.15, pan = 0, gain = 0.2, type = 'sine', delay = 0 }: ToneOpts) {
  if (muted) return
  const a = ac()
  if (!a) return
  const t0 = a.currentTime + delay
  const osc = a.createOscillator()
  const g = a.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  osc.connect(g)
  if (a.createStereoPanner) {
    const p = a.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    g.connect(p).connect(a.destination)
  } else {
    g.connect(a.destination)
  }
  osc.start(t0)
  osc.stop(t0 + duration + 0.02)
}

/** Framing tone: pitch rises with score (0..1). */
export function guidanceTone(score: number) {
  tone({ freq: 300 + score * 700, duration: 0.09, gain: 0.12, type: 'triangle' })
}

export const chime = {
  ready: () => {
    tone({ freq: 660, duration: 0.12 })
    tone({ freq: 880, duration: 0.2, delay: 0.12 })
  },
  capture: () => {
    tone({ freq: 880, duration: 0.08 })
    tone({ freq: 1320, duration: 0.18, delay: 0.09 })
  },
  listening: () => tone({ freq: 520, duration: 0.1, type: 'square', gain: 0.08 }),
  done: () => {
    tone({ freq: 880, duration: 0.08 })
    tone({ freq: 660, duration: 0.14, delay: 0.09 })
  },
  error: () => tone({ freq: 220, duration: 0.25, type: 'sawtooth', gain: 0.1 }),
}

/**
 * Sonify a diagram: each node plays a tone panned by horizontal position and pitched by vertical position.
 * `positions` are 0..1 (x: left to right, y: top to bottom).
 */
export function playSequence(positions: { x: number; y: number }[], stepSec = 0.32) {
  positions.forEach((p, i) => tone({ freq: 700 - p.y * 380, pan: p.x * 2 - 1, duration: 0.25, delay: i * stepSec }))
}
