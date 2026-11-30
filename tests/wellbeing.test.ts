import { beforeEach, describe, expect, it } from 'vitest'
import { FEELINGS, checkInPlan, type Feeling } from '../src/shared/feelings'
import { MAX_LENGTH, MAX_PARKED, addThought, parseParked, removeThought, type ParkedThought } from '../src/shared/parked'
import { HARD, LEARN_BEST, PLEASE, aboutMeSections, aboutMeText, aboutMeTitle, emptyAboutMe, isAboutMeEmpty, parseAboutMe, suggestedAboutMe, toggleItem } from '../src/shared/aboutMe'
import { GROUNDING_STEPS } from '../src/ui/grounding'
import { quizExpectations } from '../src/lenses/focus/support'
import { DEFAULTS, usePrefs } from '../src/shared/prefs'
import { PROFILES, profileById } from '../src/shared/profiles'
import { profileFromSpeech } from '../src/ui/Onboarding'

const CTX = { steps: 9, minutes: 4, hasQuiz: true, moveIdea: 'Stand up and stretch your arms.' }
const ALL: Feeling[] = FEELINGS.map((f) => f.id)
const textOf = (f: Feeling) => {
  const p = checkInPlan(f, CTX)
  return [p.title, ...p.lines, ...p.tweaks.flatMap((t) => [t.label, t.done]), ...p.next.map((n) => n.label)].join(' ')
}

describe('how-are-you check-in', () => {
  it('offers six feelings, each with a word, a picture and a plain hint, including "I don\'t know"', () => {
    expect(FEELINGS).toHaveLength(6)
    expect(new Set(ALL).size).toBe(6)
    for (const f of FEELINGS) {
      expect(f.label.length).toBeGreaterThan(2)
      expect(f.emoji.length).toBeGreaterThan(0)
      expect(f.hint.length).toBeGreaterThan(5)
    }
    expect(ALL).toContain('unsure')
  })

  it('"Ready" goes straight on without another screen', () => {
    expect(checkInPlan('ready', CTX).immediate).toBe(true)
  })

  it('every other feeling gets a reply and at least one way to carry on, with exactly one main choice', () => {
    for (const f of ALL.filter((x) => x !== 'ready')) {
      const p = checkInPlan(f, CTX)
      expect(p.immediate, f).toBe(false)
      expect(p.title.length, f).toBeGreaterThan(3)
      expect(p.lines.length, f).toBeGreaterThan(0)
      expect(p.next.length, f).toBeGreaterThan(0)
      expect(p.next.filter((n) => n.primary).length, f).toBe(1)
    }
  })

  it('a tired student is offered smaller steps and doing just one', () => {
    const p = checkInPlan('tired', CTX)
    expect(p.tweaks.map((t) => t.id)).toContain('smaller-steps')
    expect(p.next.find((n) => n.primary)?.id).toBe('one-step')
    expect(p.next.map((n) => n.id)).toContain('rest')
  })

  it('a worried student is told exactly what will happen: how many steps, no timer, can stop, place saved', () => {
    const t = checkInPlan('worried', CTX).lines.join(' ')
    expect(t).toContain('9 steps')
    expect(t).toContain('About 4 minutes')
    expect(t).toMatch(/no timer/i)
    expect(t).toMatch(/stop at any time/i)
    expect(t).toMatch(/place is saved/i)
    expect(t).toMatch(/quiz/i)
    expect(checkInPlan('worried', { ...CTX, hasQuiz: false }).lines.join(' ')).not.toMatch(/quiz/i)
    expect(checkInPlan('worried', CTX).tweaks.map((x) => x.id)).toEqual(expect.arrayContaining(['park', 'calm']))
  })

  it('uses singular words for one step and one minute', () => {
    const t = checkInPlan('worried', { ...CTX, steps: 1, minutes: 1 }).lines.join(' ')
    expect(t).toContain('1 step,')
    expect(t).toContain('About 1 minute.')
  })

  it('a restless student gets a movement idea first and the option of short bursts', () => {
    const p = checkInPlan('restless', CTX)
    expect(p.lines.join(' ')).toContain(CTX.moveIdea)
    expect(p.tweaks.map((t) => t.id)).toContain('sprint')
  })

  it('an upset student is told they do not have to work, offered to stop first, and reminded about a trusted adult', () => {
    const p = checkInPlan('upset', CTX)
    expect(p.title).toMatch(/do not have to work/i)
    expect(p.next.find((n) => n.primary)?.id).toBe('rest')
    expect(p.lines.join(' ')).toMatch(/trusted adult/i)
  })

  it('"I don\'t know" is accepted without asking again', () => {
    const t = textOf('unsure')
    expect(t).toMatch(/do not need to know/i)
  })

  it('speaks calmly and literally: no exclamation marks, no pressure words, no clinical words', () => {
    for (const f of ALL) {
      const t = textOf(f)
      expect(t, f).not.toContain('!')
      expect(t, f).not.toMatch(/\b(should|must|hurry|quick(ly)?|great job|well done|good job)\b/i)
      expect(t, f).not.toMatch(/\b(diagnos\w*|disorder|symptom\w*|therapy|patient)\b/i)
    }
  })
})

describe('park a thought', () => {
  it('adds a tidied thought and ignores empty ones', () => {
    let list: ParkedThought[] = []
    list = addThought(list, '   ask   about the trip  ', 1000)
    expect(list).toHaveLength(1)
    expect(list[0].text).toBe('ask about the trip')
    expect(addThought(list, '    ')).toBe(list)
  })
  it('keeps thoughts short and keeps only the newest ones', () => {
    expect(addThought([], 'x'.repeat(500))[0].text).toHaveLength(MAX_LENGTH)
    let list: ParkedThought[] = []
    for (let i = 0; i < MAX_PARKED + 5; i++) list = addThought(list, `thought ${i}`, i)
    expect(list).toHaveLength(MAX_PARKED)
    expect(list[0].text).toBe('thought 5')
    expect(new Set(list.map((t) => t.id)).size).toBe(list.length)
  })
  it('removes one thought by id', () => {
    const list = addThought(addThought([], 'one', 1), 'two', 2)
    expect(removeThought(list, list[0].id).map((t) => t.text)).toEqual(['two'])
  })
  it('reads saved thoughts and survives broken data', () => {
    expect(parseParked(null)).toEqual([])
    expect(parseParked('not json')).toEqual([])
    expect(parseParked('{"a":1}')).toEqual([])
    expect(parseParked(JSON.stringify([{ id: 'a', text: 'ok', at: 1 }, { id: 2, text: 'bad id' }, { id: 'c', text: '  ' }, null]))).toEqual([{ id: 'a', text: 'ok', at: 1 }])
  })
})

describe('about me card', () => {
  it('suggests a sensible starting point for each profile, all from the option lists', () => {
    for (const p of PROFILES) {
      const a = suggestedAboutMe(p.id)
      for (const x of a.learnBest) expect(LEARN_BEST, p.id).toContain(x)
      for (const x of a.please) expect(PLEASE, p.id).toContain(x)
      for (const x of a.hard) expect(HARD, p.id).toContain(x)
      expect(isAboutMeEmpty(a), `${p.id} should have suggestions`).toBe(false)
    }
    expect(suggestedAboutMe('adhd').please).toContain('Let me take short movement breaks')
    expect(suggestedAboutMe('autism').please).toContain('Tell me before plans change')
    expect(suggestedAboutMe('deaf').please).toContain('Face me when you speak, and do not cover your mouth')
    expect(suggestedAboutMe('blind').please).toContain('Describe out loud what is on the board')
  })
  it('uses the student\'s interest as a strength, and starts empty without a profile', () => {
    expect(suggestedAboutMe(null, 'Cricket').strengths).toBe('I like cricket.')
    expect(isAboutMeEmpty(suggestedAboutMe(null))).toBe(true)
  })
  it('toggles options on and off', () => {
    expect(toggleItem([], 'a')).toEqual(['a'])
    expect(toggleItem(['a', 'b'], 'a')).toEqual(['b'])
  })
  it('shows only the sections that have something in them, and a title with the name if given', () => {
    const a = { ...emptyAboutMe(), name: 'Asha', please: ['Give me extra time to answer'] }
    expect(aboutMeTitle(a)).toBe('About Asha')
    expect(aboutMeTitle(emptyAboutMe())).toBe('About me')
    expect(aboutMeSections(a).map((s) => s.title)).toEqual(['Please'])
    expect(aboutMeText(a)).toBe('About Asha\n\nPlease:\n- Give me extra time to answer')
  })
  it('reads a saved card safely', () => {
    expect(parseAboutMe(null)).toBeNull()
    expect(parseAboutMe('nope')).toBeNull()
    const back = parseAboutMe(JSON.stringify({ name: 'R', please: ['x', 5], hard: 'not a list', strengths: 7 }))
    expect(back).toEqual({ name: 'R', strengths: '', learnBest: [], please: ['x'], hard: [], extra: '' })
  })
})

describe('5-4-3-2-1 grounding', () => {
  it('counts down from 5 to 1', () => {
    expect(GROUNDING_STEPS.map((s) => s.count)).toEqual([5, 4, 3, 2, 1])
  })
  it('the steps about seeing, hearing and smelling each offer another way, so everyone can do them', () => {
    for (const i of [0, 2, 3]) expect(GROUNDING_STEPS[i].text).toMatch(/\bOr\b|or, if you prefer/i)
    for (const s of GROUNDING_STEPS) expect(s.text).not.toContain('!')
  })
})

describe('steady taps and the new settings', () => {
  beforeEach(() => usePrefs.setState({ ...DEFAULTS }))
  it('are off by default except park a thought, which is harmless', () => {
    expect(DEFAULTS.steadyTaps).toBe(false)
    expect(DEFAULTS.checkIn).toBe(false)
    expect(DEFAULTS.parkThoughts).toBe(true)
  })
  it('the quiz explains how answering works when steady taps is on', () => {
    expect(quizExpectations(3, { hints: true, attempts: 2, steadyTaps: true }).join(' ')).toMatch(/pick it, then press Check/)
    expect(quizExpectations(3, { hints: true, attempts: 2 }).join(' ')).not.toMatch(/Check/)
  })
  it('profiles turn them on where they help', () => {
    expect(profileById('motor')!.settings.steadyTaps).toBe(true)
    expect(profileById('adhd')!.settings.checkIn).toBe(true)
    expect(profileById('autism')!.settings.checkIn).toBe(true)
  })
  it('has an Anxiety profile that is calm and predictable, with no countdowns', () => {
    const p = profileById('anxiety')!
    expect(p.lens).toBe('focus')
    expect(p.settings.checkIn).toBe(true)
    expect(p.settings.sprintDisplay).toBe('hidden')
    expect(p.settings.showNext).toBe(true)
    expect(p.settings.taskStarter).toBe(true)
    usePrefs.getState().applyProfile(p.id, p.lens, p.settings)
    expect(usePrefs.getState().parkThoughts).toBe(true)
  })
  it('can be picked by saying "anxiety", "worried" or "nervous"', () => {
    expect(profileFromSpeech('anxiety')?.id).toBe('anxiety')
    expect(profileFromSpeech('I get worried')?.id).toBe('anxiety')
    expect(profileFromSpeech('nervous')?.id).toBe('anxiety')
  })
  it('every profile setting is a real setting', () => {
    for (const p of PROFILES) for (const k of Object.keys(p.settings)) expect(Object.keys(DEFAULTS), `${p.id}.${k}`).toContain(k)
  })
})
