import { describe, expect, it } from 'vitest'
import { parsePageModel, spokenText } from '../src/core/pageModel'
import { layoutFigure } from '../src/core/layout'
import { askOffline } from '../src/core/client'
import { parseAnswer, parseCommand } from '../src/shared/commands'
import { initQuiz, quizReducer } from '../src/lenses/tap/quizState'
import { highlightTerms } from '../src/lenses/read/highlight'
import { newLines } from '../src/lenses/read/liveClass'
import demo from '../src/demo/fixtures/foodchain.json'

describe('page model', () => {
  it('parses the demo fixture and keeps reading order', () => {
    const m = parsePageModel(demo)
    expect(m.blocks.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6'])
    expect(m.figures[0].nodes.map((n) => n.label)).toEqual(['Grass', 'Grasshopper', 'Frog', 'Snake'])
    expect(m.quiz.length).toBe(5)
  })

  it('is forgiving: fenced JSON, missing fields, bad quiz entries', () => {
    const raw = '```json\n{"title":"T","blocks":[{"type":"weird","text":"hi"}],"quiz":[{"question":"q","options":["a","b"],"correctIndex":5}]}\n```'
    const m = parsePageModel(raw)
    expect(m.title).toBe('T')
    expect(m.blocks[0].type).toBe('paragraph')
    expect(m.blocks[0].id).toBe('b1')
    expect(m.quiz).toEqual([]) // correctIndex out of range is dropped
    expect(m.summary).toEqual([])
  })

  it('reads figure blocks from the figure description', () => {
    const m = parsePageModel(demo)
    expect(spokenText(m.blocks[3], m)).toContain('Grass is eaten by the grasshopper')
  })

  it('lays out a chain left to right and a cycle on a circle', () => {
    const m = parsePageModel(demo)
    const pts = layoutFigure(m.figures[0])
    expect(pts.map((p) => p.x)).toEqual([...pts.map((p) => p.x)].sort((a, b) => a - b))
    const cyc = layoutFigure({ ...m.figures[0], kind: 'cycle' })
    expect(new Set(cyc.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)).size).toBe(4)
  })
})

describe('offline Q&A', () => {
  const m = parsePageModel(demo)
  it('answers the headline demo question from the bundled FAQ', () => {
    expect(askOffline(m, 'what eats the frog')).toMatch(/^The snake/)
  })
  it('falls back to the closest page text, and admits when it has nothing', () => {
    expect(askOffline(m, 'Which animals are consumers?')).toMatch(/closest part/i)
    expect(askOffline(m, 'zzz qqq')).toMatch(/can't find that/i)
  })
})

describe('voice commands', () => {
  it('recognises short commands', () => {
    expect(parseCommand('Next!').type).toBe('next')
    expect(parseCommand('go back').type).toBe('prev')
    expect(parseCommand('please slow down').type).toBe('slower')
    expect(parseCommand('new page').type).toBe('newPage')
    expect(parseCommand('spell photosynthesis')).toEqual({ type: 'spell', word: 'photosynthesis' })
  })
  it('treats long sentences as questions even if they contain a command word', () => {
    const c = parseCommand('what does the frog eat next in the chain')
    expect(c.type).toBe('question')
  })
  it('answers by letter, ordinal, or text', () => {
    const opts = ['The grasshopper', 'The snake', 'The grass', 'Nothing']
    expect(parseAnswer('B', opts)).toBe(1)
    expect(parseAnswer('option c', opts)).toBe(2)
    expect(parseAnswer("it's the second one", opts)).toBe(1)
    expect(parseAnswer('the snake', opts)).toBe(1)
    expect(parseAnswer('banana', opts)).toBeNull()
  })
})

describe('quiz state', () => {
  const qs = parsePageModel(demo).quiz.slice(0, 2)
  it('first-try correct counts as a star', () => {
    let s = initQuiz(qs)
    s = quizReducer(s, { type: 'choose', option: qs[0].correctIndex })
    expect(s.settled).toBe('correct')
    expect(s.firstTry).toEqual([0])
    s = quizReducer(s, { type: 'next' })
    expect(s.pos).toBe(1)
  })
  it('wrong answers are gentle: retry once, then reveal, never fail', () => {
    let s = initQuiz(qs)
    const wrong = [0, 1, 2, 3].filter((i) => i !== qs[0].correctIndex)
    s = quizReducer(s, { type: 'choose', option: wrong[0] })
    expect(s.settled).toBeNull()
    s = quizReducer(s, { type: 'choose', option: wrong[0] }) // same wrong option again: ignored
    expect(s.wrong.length).toBe(1)
    s = quizReducer(s, { type: 'choose', option: wrong[1] })
    expect(s.settled).toBe('revealed')
    expect(s.missed).toEqual([0])
    s = quizReducer(s, { type: 'next' })
    s = quizReducer(s, { type: 'choose', option: qs[1].correctIndex })
    s = quizReducer(s, { type: 'next' })
    expect(s.finished).toBe(true)
  })
  it('cannot advance before the question is settled', () => {
    const s = quizReducer(initQuiz(qs), { type: 'next' })
    expect(s.pos).toBe(0)
  })
  it('updates maxAttempts dynamically when settings change', () => {
    const s = quizReducer(initQuiz(qs, 2), { type: 'setAttempts', maxAttempts: 3 })
    expect(s.maxAttempts).toBe(3)
  })
})

describe('read lens helpers', () => {
  it('highlights key terms, longest first, case-insensitively', () => {
    const terms = [
      { term: 'Food chain', definition: 'x' },
      { term: 'chain', definition: 'y' },
    ]
    const segs = highlightTerms('A food chain shows energy.', terms)
    expect(segs.filter((s) => s.term).map((s) => s.text)).toEqual(['food chain'])
  })
  it('highlights plurals as one piece and never matches inside other words', () => {
    const terms = [{ term: 'Consumer', definition: 'x' }, { term: 'Energy', definition: 'y' }]
    const segs = highlightTerms('The consumers use energy, not Energyless things or reconsumer.', terms)
    expect(segs.filter((s) => s.term).map((s) => s.text)).toEqual(['consumers', 'energy'])
  })
  it('live class only shows what is new on the board', () => {
    const prev = ['Photosynthesis needs light', 'CO2 + water']
    const next = ['Photosynthesis needs light!', 'CO2 + water', 'Oxygen is released']
    expect(newLines(prev, next)).toEqual(['Oxygen is released'])
  })
})
