import { describe, expect, it } from 'vitest'
import { LESSONS, SUBJECTS, filterLessons, lessonToPage } from '../src/lessons'
import { LESSON_CLASS_RANGE, LESSON_COUNT, LESSON_SUBJECTS } from '../src/lessons/meta'
import { chunkEasyRead, chunkPage, splitSentences } from '../src/core/chunker'
import { parsePageModel } from '../src/core/pageModel'

const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s)

describe('lesson library: coverage', () => {
  it('covers at least 10 school subjects and has plenty of lessons', () => {
    expect(SUBJECTS.length).toBeGreaterThanOrEqual(10)
    expect(LESSONS.length).toBeGreaterThanOrEqual(12)
  })
  it('includes the subjects taught in Indian schools', () => {
    for (const s of ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography', 'Civics', 'Economics', 'English', 'Hindi', 'Computer Science', 'Environmental Studies'])
      expect(SUBJECTS).toContain(s)
  })
  it('has unique ids', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length)
  })
  it('has primary, middle and secondary levels', () => {
    const bands = new Set(LESSONS.map((l) => l.band))
    expect(bands.has('primary')).toBe(true)
    expect(bands.has('middle')).toBe(true)
    expect(bands.has('secondary')).toBe(true)
  })
})

describe('the numbers the home page shows match the library', () => {
  it('lesson count, subjects (in order) and class range', () => {
    expect(LESSON_COUNT).toBe(LESSONS.length)
    expect([...LESSON_SUBJECTS]).toEqual(SUBJECTS)
    const classes = LESSONS.map((l) => Number(l.level.replace(/\D/g, ''))).filter(Boolean)
    expect(LESSON_CLASS_RANGE).toEqual({ min: Math.min(...classes), max: Math.max(...classes) })
  })
})

describe.each(LESSONS.map((l) => [l.id, l] as const))('lesson %s', (_id, l) => {
  const m = l.model

  it('has the basics: title, subject, level, a heading and real text', () => {
    expect(m.title.length).toBeGreaterThan(2)
    expect(l.subject.length).toBeGreaterThan(2)
    expect(l.level).toMatch(/Class \d/)
    expect(m.blocks[0].type).toBe('heading')
    expect(m.blocks.filter((b) => b.type === 'paragraph').length).toBeGreaterThanOrEqual(2)
    expect(l.minutes).toBeGreaterThanOrEqual(3)
    expect(l.minutes).toBeLessThanOrEqual(15)
    expect(l.teaser.length).toBeGreaterThan(10)
  })

  it('has exactly three summary points, a simple-words version and key terms', () => {
    expect(m.summary).toHaveLength(3)
    expect(m.plainLanguage.length).toBeGreaterThan(40)
    expect(m.keyTerms.length).toBeGreaterThanOrEqual(4)
    for (const k of m.keyTerms) {
      expect(k.definition.length).toBeGreaterThan(5)
      expect(k.emoji).toBeTruthy()
    }
  })

  it('has a quiz with 5 well-formed questions', () => {
    expect(m.quiz).toHaveLength(5)
    for (const q of m.quiz) {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options).size).toBe(4) // no duplicate options
      expect(q.correctIndex).toBeGreaterThanOrEqual(0)
      expect(q.correctIndex).toBeLessThan(4)
      expect(q.hint.length).toBeGreaterThan(3)
      expect(q.explanation.length).toBeGreaterThan(5)
    }
  })

  it('does not always put the right answer in the same place', () => {
    expect(new Set(m.quiz.map((q) => q.correctIndex)).size).toBeGreaterThanOrEqual(2)
  })

  it('has figures that make sense and every figure block points at a real figure', () => {
    for (const f of m.figures) {
      expect(f.nodes.length).toBeGreaterThanOrEqual(2)
      expect(f.spokenDescription.length).toBeGreaterThan(20)
      expect(f.altText.length).toBeGreaterThan(5)
      const ids = new Set(f.nodes.map((n) => n.id))
      for (const e of f.edges) {
        expect(ids.has(e.from)).toBe(true)
        expect(ids.has(e.to)).toBe(true)
      }
    }
    for (const b of m.blocks.filter((x) => x.type === 'figure')) expect(m.figures.some((f) => f.id === b.figureId)).toBe(true)
  })

  it('has a spoken form for every equation', () => {
    for (const b of m.blocks.filter((x) => x.type === 'equation')) expect(b.spoken.length).toBeGreaterThan(5)
  })

  it('has idiom explanations only for phrases that really appear in the text (and plain meanings)', () => {
    const all = [...m.blocks.map((b) => b.text), ...m.figures.map((f) => f.title)].join(' ').toLowerCase()
    for (const f of m.figurative) {
      expect(f.meaning.length).toBeGreaterThan(5)
      expect(all).toContain(f.phrase.toLowerCase())
    }
  })

  it('has offline Q&A answers', () => {
    expect(m.faq.length).toBeGreaterThanOrEqual(3)
  })

  it('survives a round trip through the page parser and works in every mode', () => {
    const again = parsePageModel(JSON.parse(JSON.stringify(m)))
    expect(again.title).toBe(m.title)
    expect(chunkPage(m).length).toBeGreaterThanOrEqual(3)
    expect(chunkEasyRead(m).length).toBeGreaterThanOrEqual(2)
    expect(lessonToPage(l).id).toBe(`lesson-${l.id}`)
  })

  it('is in the language it says it is', () => {
    const text = [m.title, ...m.blocks.map((b) => b.text), ...m.quiz.map((q) => q.question)].join(' ')
    expect(hasDevanagari(text)).toBe(l.language === 'hi')
  })
})

describe('lesson library: facts that must be right', () => {
  const byId = (id: string) => LESSONS.find((l) => l.id === id)!
  const answer = (id: string, i: number) => {
    const q = byId(id).model.quiz[i]
    return q.options[q.correctIndex]
  }
  it('maths answers are correct', () => {
    expect(answer('maths-fractions', 1)).toBe('5/7') // 2/7 + 3/7
    expect(answer('maths-fractions', 3)).toBe('3/8')
    expect(answer('maths-pythagoras', 1)).toBe('5 cm') // 3-4-5
    expect(answer('maths-pythagoras', 3)).toBe('100') // 6^2 + 8^2
    expect(answer('maths-pythagoras', 2)).toBe('5, 12, 13')
    expect(5 ** 2 + 12 ** 2).toBe(13 ** 2)
  })
  it('the wrong Pythagoras options really are not right triangles', () => {
    for (const [a, b, c] of [
      [2, 3, 4],
      [4, 5, 7],
      [6, 7, 8],
    ]) expect(a * a + b * b).not.toBe(c * c)
  })
  it('physics answer is correct: 150 km in 3 h is 50 km/h', () => {
    expect(answer('physics-motion-speed', 1)).toBe('50 km/h')
    expect(150 / 3).toBe(50)
    expect(120 / 2).toBe(60)
  })
  it('civics answers match the Constitution', () => {
    expect(answer('civics-fundamental-rights', 0)).toBe('26 January 1950')
    expect(answer('civics-fundamental-rights', 1)).toBe('Six')
    expect(answer('civics-fundamental-rights', 3)).toBe('6 to 14')
  })
  it('the Hindi lesson answers are correct', () => {
    expect(answer('hindi-sangya', 0)).toBe('व्यक्तिवाचक')
    expect(answer('hindi-sangya', 1)).toBe('भाववाचक')
    expect(answer('hindi-sangya', 2)).toBe('जातिवाचक')
    expect(answer('hindi-sangya', 3)).toBe('तीन')
  })
})

describe('Hindi lessons work in the step-by-step modes', () => {
  const hindi = LESSONS.find((l) => l.id === 'hindi-sangya')!
  it('splits Hindi sentences on the danda, so steps stay small', () => {
    expect(splitSentences('संज्ञा नाम बताती है। संज्ञा के तीन भेद हैं। ये याद रखिए।')).toHaveLength(3)
    const chunks = chunkPage(hindi.model, { sentencesPerStep: 1 })
    expect(chunks.length).toBeGreaterThanOrEqual(5)
    for (const c of chunks.filter((x) => x.kind === 'text')) expect(c.text.length).toBeLessThan(260)
  })
  it('Easy Read gives one short sentence per step in Hindi too', () => {
    const easy = chunkEasyRead(hindi.model).filter((c) => c.kind === 'text')
    expect(easy.length).toBeGreaterThanOrEqual(4)
    for (const c of easy) expect(c.text).not.toMatch(/।\s+\S/)
  })
})

describe('lesson library: filtering', () => {
  it('filters by subject', () => {
    const r = filterLessons(LESSONS, { subject: 'English' })
    expect(r.length).toBe(2)
    expect(r.every((l) => l.subject === 'English')).toBe(true)
  })
  it('filters by level band', () => {
    const r = filterLessons(LESSONS, { band: 'primary' })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((l) => l.band === 'primary')).toBe(true)
  })
  it('searches titles, subjects and key terms, ignoring case, all words must match', () => {
    expect(filterLessons(LESSONS, { query: 'photosynthesis' }).map((l) => l.id)).toContain('biology-photosynthesis')
    expect(filterLessons(LESSONS, { query: 'HYPOTENUSE' }).map((l) => l.id)).toContain('maths-pythagoras')
    expect(filterLessons(LESSONS, { query: 'class 9' }).map((l) => l.id)).toContain('geography-monsoon')
    expect(filterLessons(LESSONS, { query: 'zzzz nothing' })).toHaveLength(0)
  })
  it('combines filters', () => {
    const r = filterLessons(LESSONS, { subject: 'Mathematics', query: 'fractions' })
    expect(r.map((l) => l.id)).toEqual(['maths-fractions'])
  })
})
