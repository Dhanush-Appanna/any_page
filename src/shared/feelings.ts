/**
 * "How are you right now?" A short, optional check-in before a page.
 *
 * Why: many autistic people find it hard to identify their own feelings (alexithymia is found in about half of autistic
 * people in studies), emotion regulation is a common difficulty with ADHD, and anxiety and low energy make starting harder.
 * Naming a feeling with words, a picture and a plain hint, and then getting a page that fits, is a support many schools use.
 *
 * Rules this follows: nothing is saved or sent anywhere; "I don't know" is always a fine answer; every suggestion is optional
 * and needs a tap; the language is literal and calm, with no praise, no pressure and no clinical words.
 */

export type Feeling = 'ready' | 'tired' | 'worried' | 'restless' | 'upset' | 'unsure'

export interface FeelingOption {
  id: Feeling
  label: string
  emoji: string
  /** A plain description, so the student does not have to know the word. */
  hint: string
}

export const FEELINGS: FeelingOption[] = [
  { id: 'ready', label: 'Ready', emoji: '🙂', hint: 'I feel okay to start' },
  { id: 'tired', label: 'Tired', emoji: '😴', hint: 'Low energy today' },
  { id: 'worried', label: 'Worried', emoji: '😟', hint: 'Nervous or unsure' },
  { id: 'restless', label: 'Restless', emoji: '🌀', hint: 'Fidgety, hard to sit still' },
  { id: 'upset', label: 'Upset', emoji: '😣', hint: 'Sad, angry or overwhelmed' },
  { id: 'unsure', label: "I don't know", emoji: '❔', hint: 'That is okay too' },
]

/** A change the student can choose to make. Nothing happens until they tap it. */
export type TweakId = 'smaller-steps' | 'calm' | 'sprint' | 'park'
/** How to carry on from the check-in. */
export type NextId = 'one-step' | 'all' | 'rest'

export interface CheckInPlan {
  /** Go straight on: there is nothing to say (the student said they are ready). */
  immediate: boolean
  title: string
  lines: string[]
  tweaks: { id: TweakId; label: string; done: string }[]
  next: { id: NextId; label: string; primary?: boolean }[]
}

export interface CheckInContext {
  steps: number
  minutes: number
  hasQuiz: boolean
  /** A small movement idea for restless students (from the break ideas). */
  moveIdea: string
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const SMALLER = { id: 'smaller-steps' as const, label: 'Make the steps smaller', done: 'Smaller steps are on. You can change this in Settings.' }
const CALM = { id: 'calm' as const, label: 'Use the calm look', done: 'The calm look is on: softer colours, no movement and no sounds.' }
const SPRINT = { id: 'sprint' as const, label: 'Work in 5-minute bursts', done: 'A 5-minute burst has started. It will suggest a break when it ends, and it never locks anything.' }
const PARK = (label: string) => ({ id: 'park' as const, label, done: 'Parked. You will see it again at the end of this page.' })

export function checkInPlan(feeling: Feeling, ctx: CheckInContext): CheckInPlan {
  const steps = plural(ctx.steps, 'step', 'steps')
  const minutes = plural(Math.max(1, ctx.minutes), 'minute', 'minutes')
  switch (feeling) {
    case 'ready':
      return { immediate: true, title: 'Okay.', lines: [], tweaks: [], next: [{ id: 'all', label: 'Start', primary: true }] }
    case 'tired':
      return {
        immediate: false,
        title: 'Small steps today.',
        lines: ['Low energy is real. Smaller steps can make it easier.', `This page has ${steps}. You do not have to finish them all today.`],
        tweaks: [SMALLER],
        next: [
          { id: 'one-step', label: 'Just one step', primary: true },
          { id: 'all', label: 'Carry on as normal' },
          { id: 'rest', label: 'Not today' },
        ],
      }
    case 'worried':
      return {
        immediate: false,
        title: 'Here is what will happen.',
        lines: [
          `${steps}, one at a time. About ${minutes}.`,
          'There is no timer. Nobody sees your answers but you.',
          ...(ctx.hasQuiz ? ['At the end there is a short quiz, only if you want it.'] : []),
          'You can stop at any time. Your place is saved.',
        ],
        tweaks: [PARK('Park a worry for later'), CALM],
        next: [
          { id: 'one-step', label: 'Start with one step', primary: true },
          { id: 'all', label: 'Start' },
        ],
      }
    case 'restless':
      return {
        immediate: false,
        title: 'Move first, then read.',
        lines: [`Try this before you start: ${ctx.moveIdea}`, 'Short bursts can help when sitting still is hard.'],
        tweaks: [SPRINT],
        next: [
          { id: 'all', label: "I'm ready", primary: true },
          { id: 'one-step', label: 'Just one step' },
        ],
      }
    case 'upset':
      return {
        immediate: false,
        title: 'You do not have to work right now.',
        lines: ['It is okay to stop and look after yourself first.', 'If you feel upset or unsafe, tell a trusted adult. They want to help.'],
        tweaks: [PARK('Write down what is on my mind')],
        next: [
          { id: 'rest', label: 'Stop for now', primary: true },
          { id: 'one-step', label: 'Try one small step' },
          { id: 'all', label: 'Carry on' },
        ],
      }
    case 'unsure':
      return {
        immediate: false,
        title: "That's okay.",
        lines: ['Feelings can be hard to name. You do not need to know.', 'You can start small and see how it goes.'],
        tweaks: [],
        next: [
          { id: 'one-step', label: 'Just one step', primary: true },
          { id: 'all', label: 'All of it' },
        ],
      }
  }
}

/** Ask once per visit, not on every page: being asked again and again is its own kind of pressure. */
const ASKED_KEY = 'anypage:checked-in'
export function alreadyCheckedIn(): boolean {
  try {
    return sessionStorage.getItem(ASKED_KEY) === '1'
  } catch {
    return false
  }
}
export function rememberCheckedIn(): void {
  try {
    sessionStorage.setItem(ASKED_KEY, '1')
  } catch {
    /* storage unavailable: the student may simply be asked again */
  }
}
