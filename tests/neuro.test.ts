import { beforeEach, describe, expect, it } from 'vitest'
import { chunkPage } from '../src/core/chunker'
import { parsePageModel } from '../src/core/pageModel'
import { BREAK_IDEAS, isPartlyDone, pickBreakIdea, progressFeedback, quizExpectations, resumeIndex, sprintView } from '../src/lenses/focus/support'
import { buildTerms, highlightTerms } from '../src/lenses/read/highlight'
import { initQuiz, quizReducer } from '../src/lenses/tap/quizState'
import { DEFAULTS, usePrefs } from '../src/shared/prefs'
import { profileById } from '../src/shared/profiles'
import demo from '../src/demo/fixtures/foodchain.json'

const model = parsePageModel(demo)
const chunks = chunkPage(model)

describe('resume where you left off', () => {
  it('opens at the first step that is not done', () => {
    expect(resumeIndex(chunks, new Set())).toBe(0)
    expect(resumeIndex(chunks, new Set([chunks[0].id, chunks[1].id]))).toBe(2)
  })
  it('skips over gaps correctly (steps done out of order)', () => {
    expect(resumeIndex(chunks, new Set([chunks[1].id]))).toBe(0)
  })
  it('a finished page opens at the beginning, not past the end', () => {
    expect(resumeIndex(chunks, new Set(chunks.map((c) => c.id)))).toBe(0)
  })
  it('only says "welcome back" when some, but not all, steps are done', () => {
    expect(isPartlyDone(chunks, new Set())).toBe(false)
    expect(isPartlyDone(chunks, new Set([chunks[0].id]))).toBe(true)
    expect(isPartlyDone(chunks, new Set(chunks.map((c) => c.id)))).toBe(false)
  })
})

describe('neutral feedback', () => {
  it('states facts only: what is done and what is left', () => {
    expect(progressFeedback(3, 9)).toBe('Step 3 done. 6 steps to go.')
    expect(progressFeedback(8, 9)).toBe('Step 8 done. 1 step to go.')
    expect(progressFeedback(9, 9)).toMatch(/last one/)
  })
  it('has no praise, points or streaks', () => {
    for (const n of [1, 4, 8, 9]) expect(progressFeedback(n, 9)).not.toMatch(/great|amazing|streak|point|score|well done|good job/i)
  })
})

describe('movement breaks', () => {
  it('always returns a real idea, whatever the seed', () => {
    for (const n of [0, 1, 7, 8, 12345.9, -3]) expect(BREAK_IDEAS).toContain(pickBreakIdea(n))
  })
})

describe('sprint display (time blindness vs. countdown anxiety)', () => {
  it('quiet bar shows a fraction and no numbers', () => {
    const v = sprintView(150, 300, 'bar')
    expect(v.fraction).toBeCloseTo(0.5)
    expect(v.label).not.toMatch(/\d/)
  })
  it('numbers show minutes and seconds', () => {
    expect(sprintView(125, 300, 'numbers').label).toBe('2:05')
  })
  it('hidden shows neither a fraction nor a number', () => {
    const v = sprintView(125, 300, 'hidden')
    expect(v.fraction).toBeNull()
    expect(v.label).not.toMatch(/\d/)
  })
  it('screen readers are told about how much is left in minutes, whatever the display', () => {
    for (const d of ['bar', 'numbers', 'hidden'] as const) expect(sprintView(125, 300, d).spoken).toMatch(/3 minutes/)
  })
  it('never goes negative', () => {
    expect(sprintView(-5, 300, 'numbers').label).toBe('0:00')
    expect(sprintView(-5, 300, 'bar').fraction).toBe(0)
  })
})

describe('quiz: what to expect and skipping', () => {
  it('says there is no timer and that skipping and stopping are fine', () => {
    const text = quizExpectations(5, { hints: true, attempts: 2 }).join(' ')
    expect(text).toMatch(/5 questions/)
    expect(text).toMatch(/no timer/i)
    expect(text).toMatch(/skip/i)
    expect(text).toMatch(/stop/i)
  })
  it('describes a single try honestly', () => {
    expect(quizExpectations(3, { hints: true, attempts: 1 }).join(' ')).toMatch(/show you the right one/)
  })
  it('skipping moves on without counting as a mistake', () => {
    const qs = model.quiz.slice(0, 3)
    let s = initQuiz(qs)
    s = quizReducer(s, { type: 'skip' })
    expect(s.pos).toBe(1)
    expect(s.skipped).toEqual([0])
    expect(s.missed).toEqual([])
    expect(s.firstTry).toEqual([])
  })
  it('can skip the last question and finish', () => {
    let s = initQuiz(model.quiz.slice(0, 1))
    s = quizReducer(s, { type: 'skip' })
    expect(s.finished).toBe(true)
  })
  it('cannot skip a question that is already settled', () => {
    const qs = model.quiz.slice(0, 2)
    let s = initQuiz(qs)
    s = quizReducer(s, { type: 'choose', option: qs[0].correctIndex })
    expect(quizReducer(s, { type: 'skip' })).toBe(s)
  })
})

describe('figurative language helper', () => {
  it('the demo page explains "food chain" literally', () => {
    const f = model.figurative.find((x) => x.phrase === 'food chain')
    expect(f?.meaning).toMatch(/not a real chain/i)
  })
  it('highlights a figurative phrase and keeps the flag', () => {
    const terms = model.figurative.map((f) => ({ term: f.phrase, definition: f.meaning, figurative: true }))
    const segs = highlightTerms('A food chain shows who eats whom.', terms)
    const hit = segs.find((s) => s.term)
    expect(hit?.text).toBe('food chain')
    expect(hit?.term?.figurative).toBe(true)
  })
  it('when a phrase is both a key word and not literal, the "not literal" explanation wins the underline', () => {
    const terms = buildTerms(model.keyTerms, model.figurative, true)
    const hit = highlightTerms('A food chain shows who eats whom.', terms).find((s) => s.term)
    expect(hit?.term?.figurative).toBe(true)
    expect(hit?.term?.definition).toMatch(/not a real chain/i)
  })
  it('without the setting, only key words are underlined', () => {
    const terms = buildTerms(model.keyTerms, model.figurative, false)
    expect(terms.some((t) => t.figurative)).toBe(false)
    const hit = highlightTerms('A food chain shows who eats whom.', terms).find((s) => s.term)
    expect(hit?.term?.figurative).toBeFalsy()
  })
  it('is optional in the data: old or partial AI output still parses', () => {
    expect(parsePageModel({ title: 'x' }).figurative).toEqual([])
    expect(parsePageModel({ figurative: [{ phrase: 'raining cats and dogs' }] }).figurative[0].meaning).toBe('')
  })
})

describe('profiles use the research', () => {
  beforeEach(() => usePrefs.setState({ ...DEFAULTS }))
  const apply = (id: string) => {
    const p = profileById(id)!
    usePrefs.getState().applyProfile(p.id, p.lens, p.settings)
  }
  it('ADHD: start small, one sentence per step, a quiet timer bar', () => {
    apply('adhd')
    const s = usePrefs.getState()
    expect(s.taskStarter).toBe(true)
    expect(s.stepSize).toBe(1)
    expect(s.sprintDisplay).toBe('bar')
  })
  it('Autism: calm, no countdown, idioms explained, no sudden sound or vibration', () => {
    apply('autism')
    const s = usePrefs.getState()
    expect(s.calm).toBe(true)
    expect(s.sprintDisplay).toBe('hidden')
    expect(s.literalHelp).toBe(true)
    expect(s.sounds).toBe(false)
    expect(s.haptics).toBe(false)
    expect(s.showNext).toBe(true)
  })
  it('profiles do not leak into each other', () => {
    apply('autism')
    apply('adhd')
    const s = usePrefs.getState()
    expect(s.literalHelp).toBe(false)
    expect(s.calm).toBe(false)
  })
  it('no profile ever turns on a countdown the student did not choose', () => {
    for (const id of ['blind', 'deaf', 'nonspeaking', 'motor', 'adhd', 'dyslexia', 'autism', 'learning']) {
      apply(id)
      expect(usePrefs.getState().sprintDisplay).not.toBe('numbers')
    }
  })
})
