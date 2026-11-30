/**
 * "About me" card: a short, student-made summary of how they learn and what helps, to show or print for a teacher.
 *
 * It follows the idea of one-page profiles used in person-centred planning in schools, and supports self-advocacy
 * (knowing yourself and being able to say what you need). The student writes it and decides who sees it.
 * It stays on this device and is never sent anywhere. Suggestions are only a starting point and are all editable.
 */

export interface AboutMe {
  name: string
  /** Things I am good at or like. */
  strengths: string
  learnBest: string[]
  please: string[]
  hard: string[]
  extra: string
}

export const LEARN_BEST = [
  'Seeing it written down',
  'Hearing it read aloud',
  'Pictures and diagrams',
  'Doing it myself',
  'Small steps, one at a time',
  'Knowing what comes next',
  'A quiet place to work',
]

export const PLEASE = [
  'Give me one instruction at a time',
  'Give me extra time to answer',
  'Let me take short movement breaks',
  'Tell me before plans change',
  'Check in with me quietly, not in front of everyone',
  'Let me answer in writing, by pointing or by signing',
  'Face me when you speak, and do not cover your mouth',
  'Describe out loud what is on the board',
  'Use plain words and say exactly what you mean',
  'Avoid sudden loud noises when you can',
]

export const HARD = [
  'Getting started on a task',
  'Remembering several instructions',
  'Noisy or crowded rooms',
  'Sitting still for a long time',
  'Reading long pieces of text',
  'Speaking in front of the class',
  'Sudden changes',
  'Handwriting',
  'Bright lights',
]

/** Starting suggestions for each profile. Only a draft: the student keeps, removes or adds anything. */
const SUGGESTED: Record<string, Partial<Pick<AboutMe, 'learnBest' | 'please' | 'hard'>>> = {
  blind: { learnBest: ['Hearing it read aloud'], please: ['Describe out loud what is on the board', 'Give me extra time to answer'] },
  deaf: {
    learnBest: ['Seeing it written down', 'Pictures and diagrams'],
    please: ['Face me when you speak, and do not cover your mouth', 'Let me answer in writing, by pointing or by signing'],
    hard: ['Noisy or crowded rooms'],
  },
  nonspeaking: { please: ['Let me answer in writing, by pointing or by signing', 'Give me extra time to answer'], hard: ['Speaking in front of the class'] },
  motor: { please: ['Give me extra time to answer', 'Let me answer in writing, by pointing or by signing'], hard: ['Handwriting'] },
  adhd: {
    learnBest: ['Small steps, one at a time', 'Doing it myself'],
    please: ['Give me one instruction at a time', 'Let me take short movement breaks'],
    hard: ['Getting started on a task', 'Remembering several instructions', 'Sitting still for a long time'],
  },
  dyslexia: { learnBest: ['Hearing it read aloud', 'Pictures and diagrams'], please: ['Give me extra time to answer'], hard: ['Reading long pieces of text'] },
  autism: {
    learnBest: ['Knowing what comes next', 'A quiet place to work'],
    please: ['Tell me before plans change', 'Use plain words and say exactly what you mean', 'Avoid sudden loud noises when you can'],
    hard: ['Sudden changes', 'Noisy or crowded rooms'],
  },
  learning: {
    learnBest: ['Small steps, one at a time', 'Pictures and diagrams'],
    please: ['Give me one instruction at a time', 'Use plain words and say exactly what you mean'],
    hard: ['Remembering several instructions'],
  },
  anxiety: {
    learnBest: ['Knowing what comes next'],
    please: ['Check in with me quietly, not in front of everyone', 'Tell me before plans change'],
    hard: ['Speaking in front of the class'],
  },
}

export function emptyAboutMe(): AboutMe {
  return { name: '', strengths: '', learnBest: [], please: [], hard: [], extra: '' }
}

export function suggestedAboutMe(profileId: string | null, interest = ''): AboutMe {
  const s = (profileId && SUGGESTED[profileId]) || {}
  return {
    ...emptyAboutMe(),
    strengths: interest.trim() ? `I like ${interest.trim().toLowerCase()}.` : '',
    learnBest: [...(s.learnBest ?? [])],
    please: [...(s.please ?? [])],
    hard: [...(s.hard ?? [])],
  }
}

export function toggleItem(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

export interface AboutMeSection {
  title: string
  items: string[]
}

/** The card as headed lists, leaving out anything empty. */
export function aboutMeSections(a: AboutMe): AboutMeSection[] {
  const text = (t: string) => (t.trim() ? [t.trim()] : [])
  return [
    { title: 'I am good at and I like', items: text(a.strengths) },
    { title: 'I learn best with', items: a.learnBest },
    { title: 'Please', items: a.please },
    { title: 'Things that are hard for me', items: a.hard },
    { title: 'Also', items: text(a.extra) },
  ].filter((s) => s.items.length > 0)
}

export function aboutMeTitle(a: AboutMe): string {
  return a.name.trim() ? `About ${a.name.trim()}` : 'About me'
}

/** Plain text, for copying into a message or a note. */
export function aboutMeText(a: AboutMe): string {
  const parts = [aboutMeTitle(a), ...aboutMeSections(a).map((s) => `${s.title}:\n${s.items.map((i) => `- ${i}`).join('\n')}`)]
  return parts.join('\n\n')
}

export function isAboutMeEmpty(a: AboutMe): boolean {
  return aboutMeSections(a).length === 0
}

const KEY = 'anypage:about-me'
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 120)).slice(0, 30) : [])

/** Reads a saved card, ignoring anything broken. */
export function parseAboutMe(raw: string | null): AboutMe | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    if (!v || typeof v !== 'object') return null
    return { name: str(v.name, 60), strengths: str(v.strengths, 400), learnBest: strList(v.learnBest), please: strList(v.please), hard: strList(v.hard), extra: str(v.extra, 600) }
  } catch {
    return null
  }
}

export function loadAboutMe(): AboutMe | null {
  try {
    return parseAboutMe(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function saveAboutMe(a: AboutMe): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    /* storage unavailable: the card lasts until the page is closed */
  }
}

export function deleteAboutMe(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing to delete */
  }
}
