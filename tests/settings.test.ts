import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULTS, usePrefs } from '../src/shared/prefs'
import { PROFILES, profileById } from '../src/shared/profiles'
import { profileFromSpeech } from '../src/ui/Onboarding'
import { signTuning } from '../src/sign/stabilizer'
import { chunkPage } from '../src/core/chunker'
import { initQuiz, quizReducer } from '../src/lenses/tap/quizState'
import { parsePageModel } from '../src/core/pageModel'
import demo from '../src/demo/fixtures/foodchain.json'

const apply = (id: string) => {
  const p = profileById(id)!
  usePrefs.getState().applyProfile(p.id, p.lens, p.settings)
}

beforeEach(() => usePrefs.setState({ ...DEFAULTS }))

describe('profiles', () => {
  it('covers the audiences people asked for, each mapped to a mode', () => {
    const tags = PROFILES.map((p) => p.tag)
    for (const t of ['Blind', 'Deaf', 'Non-speaking', 'Motor', 'ADHD', 'Dyslexia', 'Autism', 'Learning disability', 'Anxiety']) expect(tags).toContain(t)
    expect(new Set(PROFILES.map((p) => p.id)).size).toBe(PROFILES.length)
    for (const p of PROFILES) expect(['listen', 'read', 'tap', 'focus']).toContain(p.lens)
  })

  it('applies the mode and the settings', () => {
    apply('dyslexia')
    const s = usePrefs.getState()
    expect(s.lens).toBe('focus')
    expect(s.dyslexiaFont).toBe(true)
    expect(s.ruler).toBe(true)
    expect(s.spacing).toBe('loose')
    expect(s.profile).toBe('dyslexia')
  })

  it('never stacks: switching profile clears the previous one, but keeps the language', () => {
    usePrefs.getState().set({ lang: 'hi-IN' })
    apply('autism') // calm, sounds off
    apply('blind') // should bring sounds back and calm off
    const s = usePrefs.getState()
    expect(s.calm).toBe(false)
    expect(s.sounds).toBe(true)
    expect(s.lang).toBe('hi-IN')
    expect(s.lens).toBe('listen')
  })

  it('turns the microphone off for deaf and non-speaking students', () => {
    apply('deaf')
    expect(usePrefs.getState().voiceInput).toBe(false)
    apply('nonspeaking')
    expect(usePrefs.getState().voiceInput).toBe(false)
    apply('blind')
    expect(usePrefs.getState().voiceInput).toBe(true)
  })

  it('makes buttons huge for motor needs and simplifies for learning disability', () => {
    apply('motor')
    expect(usePrefs.getState().targets).toBe('xl')
    apply('learning')
    expect(usePrefs.getState().easyRead).toBe(true)
    expect(usePrefs.getState().stepSize).toBe(1)
  })

  it('reset restores defaults and keeps the language', () => {
    usePrefs.getState().set({ calm: true, textScale: 1.5, lang: 'fr-FR' })
    usePrefs.getState().reset()
    const s = usePrefs.getState()
    expect(s.calm).toBe(false)
    expect(s.textScale).toBe(1)
    expect(s.lang).toBe('fr-FR')
  })

  it('understands what people say on the picker', () => {
    expect(profileFromSpeech('I am blind')?.id).toBe('blind')
    expect(profileFromSpeech('deaf')?.id).toBe('deaf')
    expect(profileFromSpeech('I cannot speak')?.id).toBe('nonspeaking')
    expect(profileFromSpeech('non-speaking')?.id).toBe('nonspeaking')
    expect(profileFromSpeech('ADHD')?.id).toBe('adhd')
    expect(profileFromSpeech('dyslexia')?.id).toBe('dyslexia')
    expect(profileFromSpeech('autism')?.id).toBe('autism')
    expect(profileFromSpeech('banana')).toBeNull()
  })
})

describe('sign tuning', () => {
  it('slower means a longer hold, stricter means higher confidence', () => {
    expect(signTuning('quick', 'balanced', false).hold).toBeLessThan(signTuning('slow', 'balanced', false).hold)
    expect(signTuning('normal', 'relaxed', false).minConfidence).toBeLessThan(signTuning('normal', 'strict', false).minConfidence)
  })
  it('is more forgiving when only a few letters are allowed, but never below a floor', () => {
    expect(signTuning('normal', 'balanced', true).minConfidence).toBeLessThan(signTuning('normal', 'balanced', false).minConfidence)
    expect(signTuning('normal', 'relaxed', true).minConfidence).toBeGreaterThanOrEqual(0.3)
  })
})

describe('step size and quiz tries settings', () => {
  const model = parsePageModel(demo)
  it('more sentences per step means fewer, larger steps', () => {
    const one = chunkPage(model, { sentencesPerStep: 1 }).length
    const three = chunkPage(model, { sentencesPerStep: 3 }).length
    expect(one).toBeGreaterThan(three)
  })
  it('one try reveals the answer straight away', () => {
    const qs = model.quiz.slice(0, 1)
    const wrong = [0, 1, 2, 3].find((i) => i !== qs[0].correctIndex)!
    const s = quizReducer(initQuiz(qs, 1), { type: 'choose', option: wrong })
    expect(s.settled).toBe('revealed')
  })
  it('three tries allow two wrong answers before revealing', () => {
    const qs = model.quiz.slice(0, 1)
    const wrongs = [0, 1, 2, 3].filter((i) => i !== qs[0].correctIndex)
    let s = initQuiz(qs, 3)
    s = quizReducer(s, { type: 'choose', option: wrongs[0] })
    s = quizReducer(s, { type: 'choose', option: wrongs[1] })
    expect(s.settled).toBeNull()
    s = quizReducer(s, { type: 'choose', option: wrongs[2] })
    expect(s.settled).toBe('revealed')
  })
})
