import { describe, expect, it } from 'vitest'
import { chunkEasyRead, chunkPage, estimateMinutes, kindLabel, nextPreview } from '../src/core/chunker'
import { parsePageModel } from '../src/core/pageModel'
import { simplerPatch } from '../src/ui/overwhelm'
import { DEFAULTS } from '../src/shared/prefs'
import demo from '../src/demo/fixtures/foodchain.json'

const model = parsePageModel(demo)
const chunks = chunkPage(model)

describe('time estimate', () => {
  it('is at least one minute and shrinks as steps are done', () => {
    expect(estimateMinutes([])).toBe(1)
    const all = estimateMinutes(chunks)
    expect(all).toBeGreaterThanOrEqual(1)
    expect(estimateMinutes(chunks.slice(chunks.length - 1))).toBeLessThanOrEqual(all)
  })
  it('grows with the amount of text', () => {
    const long = chunks.map((c) => ({ ...c, text: (c.text + ' ').repeat(30) }))
    expect(estimateMinutes(long)).toBeGreaterThan(estimateMinutes(chunks))
  })
})

describe('what comes next', () => {
  it('describes the next step without surprises', () => {
    const figIdx = chunks.findIndex((c) => c.kind === 'figure')
    expect(nextPreview(chunks, figIdx - 1, true)).toMatch(/^Next: a picture/)
    const listIdx = chunks.findIndex((c) => c.kind === 'list')
    expect(nextPreview(chunks, listIdx - 1, true)).toBe('Next: a short list.')
  })
  it('shortens long text to a few words', () => {
    const p = nextPreview(chunks, 0, true)
    expect(p.startsWith('Next: ')).toBe(true)
    expect(p.split(' ').length).toBeLessThanOrEqual(10)
  })
  it('says clearly when it is the last step, with or without a quiz', () => {
    const last = chunks.length - 1
    expect(nextPreview(chunks, last, true)).toMatch(/last step.*quiz/i)
    expect(nextPreview(chunks, last, false)).toMatch(/last step.*done/i)
  })
  it('labels every step kind for the visual schedule', () => {
    const labels = new Set(chunks.map(kindLabel))
    expect(labels.has('Picture')).toBe(true)
    expect(labels.has('List')).toBe(true)
    expect(labels.has('Read')).toBe(true)
  })
  it('works for Easy Read steps too', () => {
    const easy = chunkEasyRead(model)
    expect(nextPreview(easy, 0, true).length).toBeGreaterThan(5)
  })
})

describe('"Make everything simpler"', () => {
  it('turns on calm, simple words and one sentence per step, with sounds off', () => {
    const { patch } = simplerPatch(DEFAULTS)
    expect(patch).toEqual({ calm: true, sounds: false, plainLanguage: true, easyRead: true, stepSize: 1 })
  })
  it('can be undone exactly, whatever the settings were before', () => {
    const before = { ...DEFAULTS, calm: false, sounds: true, plainLanguage: false, easyRead: false, stepSize: 3 as const }
    const { undo } = simplerPatch(before)
    expect(undo).toEqual({ calm: false, sounds: true, plainLanguage: false, easyRead: false, stepSize: 3 })
  })
})
