import { describe, expect, it, vi } from 'vitest'
import { parseAnswer, parseCommand } from '../src/shared/commands'
import { askOffline } from '../src/core/client'
import { parsePageModel, stripBullet } from '../src/core/pageModel'
import { loadDone, saveDone } from '../src/lenses/focus/progress'
import { LESSONS } from '../src/lessons'

/** Each of these was a real bug. */
describe('spoken quiz answers', () => {
  it('picks the option that was said, for every option of every lesson', () => {
    for (const l of LESSONS) for (const q of l.model.quiz) for (const [i, o] of q.options.entries()) expect([l.id, o, parseAnswer(o, q.options)]).toEqual([l.id, o, i])
  })
  it('keeps the order of a fraction, however it is said', () => {
    const opts = ['5/8', '8/3', '3/8', '3/5']
    for (const said of ['3/8', '3 by 8', 'three by eight', 'three over eight', 'I think it is 3/8']) expect(parseAnswer(said, opts)).toBe(2)
  })
  it('asks again instead of guessing from a word like "the"', () => {
    expect(parseAnswer('the frog', ['The grasshopper', 'The snake', 'The grass', 'Nothing'])).toBeNull()
    expect(parseAnswer('a fish', ['A cat', 'A dog'])).toBeNull()
  })
  it('understands a sentence around the letter', () => {
    expect(parseAnswer("I think it's B", ['x', 'y', 'z'])).toBe(1)
    expect(parseAnswer('toString', ['x', 'y'])).toBeNull()
  })
})

describe('voice commands', () => {
  it('treats a short question as a question', () => {
    expect(parseCommand('What comes next?')).toEqual({ type: 'question', text: 'What comes next?' })
    expect(parseCommand('next').type).toBe('next')
    expect(parseCommand('please repeat').type).toBe('repeat')
  })
  it('"spell it" spells the last key word, not the word "it"', () => {
    for (const s of ['spell', 'spell it', 'spell that']) expect(parseCommand(s)).toEqual({ type: 'spell', word: undefined })
    expect(parseCommand('spell the word frog')).toEqual({ type: 'spell', word: 'frog' })
    expect(parseCommand('spell italy')).toEqual({ type: 'spell', word: 'italy' })
  })
})

describe('answers without the AI', () => {
  it('explains a key word in its own words, in English and Hindi', () => {
    const m = LESSONS.find((l) => l.id === 'biology-photosynthesis')!.model
    const k = m.keyTerms.find((t) => !m.faq.some((f) => f.question.toLowerCase().includes(t.term.toLowerCase())))!
    expect(askOffline(m, `What is ${k.term}?`)).toContain(k.definition)
    const hi = LESSONS.find((l) => l.language === 'hi')!.model
    expect(askOffline(hi, `${hi.keyTerms[0].term} क्या है`)).not.toMatch(/can't find/)
  })
})

describe('lists', () => {
  it('drops bullets and item numbers but never part of the text', () => {
    expect(['• Grass', '- Grass', '2. Grass', '3) Grass', 'Grass'].map(stripBullet)).toEqual(Array(5).fill('Grass'))
    for (const s of ['1947: Independence', '3/4 is a fraction', '-5 is negative', '2.5 metres', '1947. A new country']) expect(stripBullet(s)).toBe(s)
  })
})

describe('focus progress', () => {
  it('is kept separately for each size of step', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
    saveDone('p', false, ['c1', 'c2', 'c3'], 1)
    expect(loadDone('p', false, 1)).toHaveLength(3)
    expect(loadDone('p', false, 2)).toEqual([])
    vi.unstubAllGlobals()
  })
  it('a page never loses text when it is parsed', () => {
    const m = parsePageModel({ blocks: [{ type: 'list', text: '1947: Independence' }] })
    expect(m.blocks[0].text).toBe('1947: Independence')
  })
})
