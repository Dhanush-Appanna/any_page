import { create } from 'zustand'

export type Lens = 'listen' | 'read' | 'tap' | 'focus'
export type Tint = 'none' | 'cream' | 'blue' | 'green' | 'rose'
export type Spacing = 'normal' | 'relaxed' | 'loose'
export type Targets = 'standard' | 'large' | 'xl'
export type SignSpeed = 'quick' | 'normal' | 'slow'
export type SignSensitivity = 'relaxed' | 'balanced' | 'strict'
export type SprintDisplay = 'numbers' | 'bar' | 'hidden'

export interface PrefsData {
  lens: Lens | null
  /** Id of the profile chosen on the "Who is this for?" page (null = custom). */
  profile: string | null

  // display
  textScale: number // whole app: 1 = default
  spacing: Spacing // line and letter spacing on reading text
  dyslexiaFont: boolean // easy-read font + extra spacing on reading text
  contrast: boolean // high contrast (black, white, yellow)
  tint: Tint // background tint (Read and Focus)
  targets: Targets // size of buttons and touch targets

  dim: number // 0-60: percent to darken the screen (light sensitivity)

  // motion and feedback
  calm: boolean // no animation, no flashes, no chimes, softer colours
  sounds: boolean // chimes and guidance tones
  haptics: boolean // vibration

  // reading aloud
  lang: string // BCP-47, e.g. 'en-US'
  speechRate: number
  voiceURI: string // '' = automatic
  autoRead: boolean // Listen lens starts reading by itself
  readAlong: boolean // Focus lens highlights the word being spoken

  // input
  voiceInput: boolean // show microphone controls
  signSpeed: SignSpeed // how long a sign must be held
  signSensitivity: SignSensitivity // how sure the model must be

  // quiz (Tap)
  maxAttempts: 1 | 2 | 3
  showHints: boolean
  steadyTaps: boolean // pick an answer, then press Check (and ignore an accidental second tap on "Done, next")

  // Read
  plainLanguage: boolean

  // Focus
  ruler: boolean
  easyRead: boolean
  stepSize: 1 | 2 | 3 // sentences per step
  termPills: boolean // key-word pictures under each step
  showNext: boolean // visual schedule, time estimate and a "what comes next" preview
  sprintMinutes: 0 | 5 | 10 | 15 // start a focus sprint automatically (0 = off)
  sprintDisplay: SprintDisplay // how a sprint shows time: a quiet bar, ticking numbers, or not at all
  taskStarter: boolean // before step 1, offer "just one step / two minutes / all of it"
  literalHelp: boolean // underline idioms and metaphors and explain them plainly
  interest: string // a topic the student likes; used for "explain with my interest"
  checkIn: boolean // "How are you right now?" before a page, once per visit
  parkThoughts: boolean // a "Park a thought" button: jot down a distraction or worry and come back to it at the end
}

export const DEFAULTS: PrefsData = {
  lens: null,
  profile: null,
  textScale: 1,
  spacing: 'normal',
  dyslexiaFont: false,
  contrast: false,
  tint: 'none',
  targets: 'standard',
  dim: 0,
  calm: false,
  sounds: true,
  haptics: true,
  lang: 'en-US',
  speechRate: 1,
  voiceURI: '',
  autoRead: true,
  readAlong: true,
  voiceInput: true,
  signSpeed: 'normal',
  signSensitivity: 'balanced',
  maxAttempts: 2,
  showHints: true,
  steadyTaps: false,
  plainLanguage: false,
  ruler: false,
  easyRead: false,
  stepSize: 2,
  termPills: true,
  showNext: true,
  sprintMinutes: 0,
  sprintDisplay: 'bar',
  taskStarter: false,
  literalHelp: false,
  interest: '',
  checkIn: false,
  parkThoughts: true,
}

interface Prefs extends PrefsData {
  set: (p: Partial<PrefsData>) => void
  /** Restore every setting to its default (keeps the chosen language). */
  reset: () => void
  /** Replace settings with a profile's preset (defaults first, so profiles never stack up). */
  applyProfile: (id: string, lens: Lens, settings: Partial<PrefsData>) => void
}

const KEY = 'anypage:prefs'
const load = (): Partial<PrefsData> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

function pick(state: Prefs): PrefsData {
  const out = {} as Record<string, unknown>
  for (const k of Object.keys(DEFAULTS)) out[k] = (state as unknown as Record<string, unknown>)[k]
  return out as unknown as PrefsData
}

export const usePrefs = create<Prefs>((set, get) => {
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(pick(get())))
    } catch {
      /* storage unavailable: settings just are not remembered */
    }
  }
  return {
    ...DEFAULTS,
    ...load(),
    set: (p) => {
      set(p)
      save()
    },
    reset: () => {
      set({ ...DEFAULTS, lang: get().lang })
      save()
    },
    applyProfile: (id, lens, settings) => {
      set({ ...DEFAULTS, lang: get().lang, ...settings, lens, profile: id })
      save()
    },
  }
})
