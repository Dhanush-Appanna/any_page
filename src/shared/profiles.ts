import type { Lens, PrefsData } from './prefs'

/**
 * "Who is this for?" profiles. Each one picks a mode and sets the settings that usually help.
 * Everything can still be changed afterwards in Settings. Labels follow the language people use for themselves;
 * for students who do not speak we say "non-speaking", which is the respectful term.
 */
export interface Profile {
  id: string
  label: string
  /** Short tag shown on the card, like a diagnosis label. */
  tag: string
  blurb: string
  lens: Lens
  /** What this profile turns on, in plain words (shown on the card). */
  sets: string[]
  settings: Partial<PrefsData>
}

export const PROFILES: Profile[] = [
  {
    id: 'blind',
    label: 'Blind or low vision',
    tag: 'Blind',
    blurb: 'Hear pages read aloud, have diagrams described, and ask questions by voice.',
    lens: 'listen',
    sets: ['Listen mode', 'Reads automatically', 'Voice questions on', 'Larger text'],
    settings: { autoRead: true, voiceInput: true, textScale: 1.25, sounds: true, targets: 'large' },
  },
  {
    id: 'deaf',
    label: 'Deaf or hard of hearing',
    tag: 'Deaf',
    blurb: 'Clear text, key words explained and diagrams redrawn. Nothing depends on sound. Sign to ask.',
    lens: 'read',
    sets: ['Read mode', 'Sounds off', 'Microphone hidden', 'Sign to ask'],
    settings: { sounds: false, voiceInput: false, haptics: true },
  },
  {
    id: 'nonspeaking',
    label: 'Non-speaking or speech difficulty',
    tag: 'Non-speaking',
    blurb: 'Ask by signing or typing, and have AnyPage say it aloud for you. No speaking needed.',
    lens: 'read',
    sets: ['Read mode', 'Microphone hidden', 'Sign to text and speech', 'Quick phrases'],
    settings: { voiceInput: false, sounds: true },
  },
  {
    id: 'motor',
    label: 'Limb difference or motor needs',
    tag: 'Motor',
    blurb: 'Quizzes with very large targets. Answer by tap, voice, sign or a single switch. No timers.',
    lens: 'tap',
    sets: ['Tap mode', 'Extra-large buttons', 'Steady taps', 'Two tries', 'No timers'],
    settings: { targets: 'xl', maxAttempts: 2, signSpeed: 'slow', signSensitivity: 'relaxed', steadyTaps: true },
  },
  {
    id: 'adhd',
    label: 'ADHD',
    tag: 'ADHD',
    blurb: 'One small step at a time, with a checklist and gentle focus sprints that never lock anything.',
    lens: 'focus',
    sets: ['Focus mode', 'How-are-you check-in', 'Start small', 'Park a thought', 'One sentence per step', 'Quiet timer bar'],
    settings: { stepSize: 1, sprintMinutes: 10, sprintDisplay: 'bar', taskStarter: true, termPills: true, readAlong: true, checkIn: true, parkThoughts: true },
  },
  {
    id: 'dyslexia',
    label: 'Dyslexia',
    tag: 'Dyslexia',
    blurb: 'Easy font, wide spacing, a reading line, a soft background and read-along highlighting.',
    lens: 'focus',
    sets: ['Focus mode', 'Easy font', 'Wide spacing', 'Reading line', 'Cream background'],
    settings: { dyslexiaFont: true, spacing: 'loose', ruler: true, tint: 'cream', readAlong: true, textScale: 1.15 },
  },
  {
    id: 'autism',
    label: 'Autism or sensory sensitivity',
    tag: 'Autism',
    blurb: 'A calm, predictable look: soft colours, no animation, no flashes and no sudden sounds.',
    lens: 'focus',
    sets: ['Focus mode', 'Calm mode', 'Sounds and vibration off', 'Plain meanings for idioms', 'No countdowns', 'How-are-you check-in'],
    settings: { calm: true, sounds: false, haptics: false, stepSize: 1, literalHelp: true, sprintDisplay: 'hidden', showNext: true, checkIn: true },
  },
  {
    id: 'learning',
    label: 'Learning or intellectual disability',
    tag: 'Learning disability',
    blurb: 'Very short sentences in simple words, with pictures for key words and read-aloud support.',
    lens: 'focus',
    sets: ['Focus mode', 'Easy Read', 'One sentence per step', 'Start small', 'Plain meanings for idioms'],
    settings: { easyRead: true, stepSize: 1, readAlong: true, termPills: true, textScale: 1.15, taskStarter: true, literalHelp: true },
  },
  {
    id: 'anxiety',
    label: 'Anxiety or worry',
    tag: 'Anxiety',
    blurb: 'Know exactly what is coming, go at your own pace, and park worries for later. Nothing is timed.',
    lens: 'focus',
    sets: ['Focus mode', 'How-are-you check-in', 'Start small', 'Park a thought', 'No countdowns', 'Three tries in quizzes'],
    settings: { checkIn: true, parkThoughts: true, taskStarter: true, sprintDisplay: 'hidden', showNext: true, maxAttempts: 3, showHints: true, sounds: false },
  },
]

export const profileById = (id: string | null) => PROFILES.find((p) => p.id === id)
