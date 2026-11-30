import type { Chunk } from '../../core/chunker'
import type { SprintDisplay } from '../../shared/prefs'

/** Where to pick up: the first step that is not done yet. A page that is all done (or never started) opens at the beginning. */
export function resumeIndex(chunks: Chunk[], done: ReadonlySet<string>): number {
  const first = chunks.findIndex((c) => !done.has(c.id))
  return first < 0 ? 0 : first
}

/** True when the student has finished some steps but not all of them. */
export function isPartlyDone(chunks: Chunk[], done: ReadonlySet<string>): boolean {
  const n = chunks.filter((c) => done.has(c.id)).length
  return n > 0 && n < chunks.length
}

/**
 * Immediate, neutral feedback. Quick feedback helps many ADHD students, but points, streaks and praise-for-compliance are criticised
 * by autistic self-advocates, so this only states facts: what is done and what is left.
 */
export function progressFeedback(stepNumber: number, total: number): string {
  const left = total - stepNumber
  if (left <= 0) return `Step ${stepNumber} done. That was the last one.`
  return `Step ${stepNumber} done. ${left} ${left === 1 ? 'step' : 'steps'} to go.`
}

/** Small movement ideas for breaks (hyperactivity often means sitting still is the hard part). */
export const BREAK_IDEAS = [
  'Stand up and stretch your arms.',
  'Roll your shoulders slowly, five times.',
  'Wiggle your fingers, then shake out your hands.',
  'Walk to the window and back.',
  'Take a slow sip of water.',
  'Push your hands together hard for five seconds, then let go.',
  'Look at something far away for a few seconds.',
]
export const pickBreakIdea = (n: number) => BREAK_IDEAS[Math.abs(Math.floor(n)) % BREAK_IDEAS.length]

/**
 * How a focus sprint shows time. Seeing time helps with "time blindness", but a ticking countdown can cause anxiety,
 * so it is a choice: a quiet bar (no numbers), numbers, or nothing at all.
 */
export function sprintView(remainingSec: number, totalSec: number, display: SprintDisplay): { label: string; fraction: number | null; spoken: string } {
  const mins = Math.max(0, Math.ceil(remainingSec / 60))
  const spoken = `Focus sprint on, about ${mins} ${mins === 1 ? 'minute' : 'minutes'} left. Press to stop.`
  if (display === 'hidden') return { label: 'Sprint on', fraction: null, spoken }
  if (display === 'bar') return { label: 'Sprint', fraction: totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0, spoken }
  const s = Math.max(0, remainingSec)
  return { label: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, fraction: null, spoken }
}

/** "What to expect" before the quiz, in plain statements (no surprises, no pressure). */
export function quizExpectations(count: number, opts: { hints: boolean; attempts: number; steadyTaps?: boolean }): string[] {
  const lines = [`${count} ${count === 1 ? 'question' : 'questions'}, one at a time.`, 'There is no timer. Take as long as you like.']
  if (opts.steadyTaps) lines.push('Tap an answer to pick it, then press Check. Nothing is answered by accident.')
  lines.push(opts.attempts === 1 ? 'If an answer is not right, it will show you the right one.' : `If an answer is not right, you can try again${opts.hints ? ' and there is a hint' : ''}.`)
  lines.push('You can skip any question and come back to it later.')
  lines.push('You can stop at any time.')
  return lines
}
