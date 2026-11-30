import { describe, expect, it } from 'vitest'
import { activeWordIndex, wordSpans } from '../src/lenses/focus/ReadAlong'
import { loadDone, saveDone } from '../src/lenses/focus/progress'

describe('read-along', () => {
  const words = wordSpans('Grass  is eaten\nby the frog.')
  it('finds word start offsets in whitespace-normalized text', () => {
    expect(words.map((w) => w.word)).toEqual(['Grass', 'is', 'eaten', 'by', 'the', 'frog.'])
    expect(words.map((w) => w.start)).toEqual([0, 6, 9, 15, 18, 22])
  })
  it('lights up the word being spoken', () => {
    expect(activeWordIndex(words, 0)).toBe(0)
    expect(activeWordIndex(words, 7)).toBe(1)
    expect(activeWordIndex(words, 16)).toBe(3)
    expect(activeWordIndex(words, 999)).toBe(5)
  })
  it('lights nothing when not speaking', () => {
    expect(activeWordIndex(words, -1)).toBe(-1)
  })
})

describe('progress storage', () => {
  it('does not crash when storage is unavailable', () => {
    // vitest runs in node here: there is no localStorage, which is the "private mode" case
    expect(loadDone('p', false)).toEqual([])
    expect(() => saveDone('p', false, ['c1'])).not.toThrow()
  })
})
