import { describe, expect, it } from 'vitest'
import { chunkEasyRead, chunkPage, groupSentences, splitSentences } from '../src/core/chunker'
import { parsePageModel } from '../src/core/pageModel'
import demo from '../src/demo/fixtures/foodchain.json'

const model = parsePageModel(demo)

describe('sentence grouping', () => {
  it('splits on sentence ends', () => {
    expect(splitSentences('One.  Two! Three?')).toEqual(['One.', 'Two!', 'Three?'])
  })
  it('groups at most two sentences per piece', () => {
    expect(groupSentences(['A.', 'B.', 'C.', 'D.', 'E.'])).toEqual(['A. B.', 'C. D.', 'E.'])
  })
  it('starts a new piece when it would get too long', () => {
    const long = 'x'.repeat(200) + '.'
    expect(groupSentences([long, long])).toHaveLength(2)
  })
})

describe('chunkPage', () => {
  const chunks = chunkPage(model)

  it('makes small steps, none longer than about two sentences', () => {
    expect(chunks.length).toBeGreaterThan(4)
    for (const c of chunks.filter((c) => c.kind === 'text')) expect(c.text.length).toBeLessThan(300)
  })
  it('keeps the diagram as its own step with the spoken description', () => {
    const fig = chunks.filter((c) => c.kind === 'figure')
    expect(fig).toHaveLength(1)
    expect(fig[0].figureId).toBe('f1')
    expect(fig[0].spoken).toContain('Grass is eaten by the grasshopper')
  })
  it('puts the heading on the steps under it instead of a step of its own', () => {
    expect(chunks.some((c) => c.kind === 'heading')).toBe(false)
    expect(chunks[0].title).toBe('The Food Chain')
  })
  it('splits the list into groups of three and loses no words', () => {
    const list = chunks.filter((c) => c.kind === 'list')
    expect(list).toHaveLength(1)
    expect(list[0].text.split('\n')).toHaveLength(3)
    const all = chunks.map((c) => c.text).join(' ')
    for (const word of ['energy', 'producer', 'Decomposers']) expect(all.toLowerCase()).toContain(word.toLowerCase())
  })
  it('gives every step a unique id', () => {
    expect(new Set(chunks.map((c) => c.id)).size).toBe(chunks.length)
  })
  it('keeps a heading that has nothing under it, and handles an empty page', () => {
    const lone = parsePageModel({ blocks: [{ type: 'heading', text: 'Only a title' }] })
    expect(chunkPage(lone).map((c) => c.text)).toEqual(['Only a title'])
    expect(chunkPage(parsePageModel({}))).toEqual([])
  })
})

describe('chunkEasyRead', () => {
  it('is one short sentence per step, then the diagram', () => {
    const c = chunkEasyRead(model)
    const text = c.filter((x) => x.kind === 'text')
    expect(text.length).toBe(splitSentences(model.plainLanguage).length)
    expect(text.every((x) => !x.text.includes('. '))).toBe(true)
    expect(c[c.length - 1].kind).toBe('figure')
  })
  it('falls back to the normal steps when a page has no simplified text', () => {
    const m = parsePageModel({ blocks: [{ type: 'paragraph', text: 'Hello there.' }] })
    expect(chunkEasyRead(m).map((c) => c.text)).toEqual(['Hello there.'])
  })
})
