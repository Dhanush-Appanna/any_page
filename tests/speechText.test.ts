import { describe, expect, it } from 'vitest'
import { detectLang, normalizeForSpeech, splitForSpeech } from '../src/shared/speechText'
import { LESSONS } from '../src/lessons'

describe('normalizeForSpeech', () => {
  it('leaves ordinary text completely unchanged (so read-along highlighting still lines up)', () => {
    const t = 'Plants make their own food. A frog eats insects.'
    expect(normalizeForSpeech(t)).toBe(t)
  })
  it('says fractions as "by"', () => {
    expect(normalizeForSpeech('5/8')).toBe('5 by 8')
    expect(normalizeForSpeech('You ate 3/4 of the roti.')).toBe('You ate 3 by 4 of the roti.')
  })
  it('does not turn dates into fractions', () => {
    expect(normalizeForSpeech('On 26/11/1949 it was adopted.')).toBe('On 26/11/1949 it was adopted.')
  })
  it('says units properly', () => {
    expect(normalizeForSpeech('60 km/h')).toBe('60 kilometres per hour')
    expect(normalizeForSpeech('10 m/s')).toBe('10 metres per second')
    expect(normalizeForSpeech('It was 30 °C today.')).toMatch(/30 degrees Celsius today/)
    expect(normalizeForSpeech('a 90° angle')).toMatch(/90 degrees angle/)
    expect(normalizeForSpeech('45%')).toBe('45 percent')
  })
  it('says maths operators as words', () => {
    expect(normalizeForSpeech('Speed = Distance ÷ Time')).toBe('Speed equals Distance divided by Time')
    expect(normalizeForSpeech('2 × 3')).toBe('2 times 3')
    expect(normalizeForSpeech('2/7 + 3/7 = 5/7')).toBe('2 by 7 plus 3 by 7 equals 5 by 7')
    expect(normalizeForSpeech('a² + b² = c²')).toBe('a squared plus b squared equals c squared')
    expect(normalizeForSpeech('√25 = 5')).toMatch(/square root of 25 equals 5/)
  })
  it('says chemical subscripts', () => {
    expect(normalizeForSpeech('H₂O')).toBe('H 2 O')
    expect(normalizeForSpeech('CO₂ in the air')).toBe('CO 2 in the air')
  })
  it('spells out era letters', () => {
    expect(normalizeForSpeech('from 2600 BCE to 1900 BCE')).toBe('from 2600 B C E to 1900 B C E')
  })
  it('does not turn a plus sign inside a word into "plus" unexpectedly, and keeps hyphens', () => {
    expect(normalizeForSpeech('well-known and long-term')).toBe('well-known and long-term')
  })
})

describe('detectLang', () => {
  it('reads Hindi text in Hindi, whatever the setting', () => {
    expect(detectLang('किसी व्यक्ति, वस्तु या स्थान के नाम को संज्ञा कहते हैं।', 'en-US')).toBe('hi-IN')
  })
  it('reads English text in English when the setting is a non-Latin language', () => {
    expect(detectLang('Plants make their own food.', 'hi-IN')).toBe('en-IN')
    expect(detectLang('Plants make their own food.', 'ar-SA')).toBe('en-IN')
  })
  it('keeps the chosen language for other Latin-script languages and for plain English', () => {
    expect(detectLang('Las plantas hacen su comida.', 'es-ES')).toBe('es-ES')
    expect(detectLang('Hello there.', 'en-US')).toBe('en-US')
  })
  it('handles text with no letters', () => {
    expect(detectLang('123 456', 'fr-FR')).toBe('fr-FR')
  })
  it('detects Arabic', () => {
    expect(detectLang('النباتات تصنع غذاءها', 'en-US')).toBe('ar-SA')
  })
})

describe('mixed-language text is read sentence by sentence in the right voice', () => {
  it('a Hindi title followed by English instructions gets two different voices', () => {
    const parts = splitForSpeech('संज्ञा. Hold anywhere on the screen to ask a question. Swipe right for the next part.')
    const langs = parts.map((p) => detectLang(p, 'en-US'))
    expect(langs[0]).toBe('hi-IN')
    expect(langs.slice(1).every((l) => l === 'en-US')).toBe(true)
  })
})

describe('splitForSpeech', () => {
  it('splits Hindi sentences on the danda', () => {
    const parts = splitForSpeech('संज्ञा नाम बताती है। संज्ञा के तीन भेद हैं। ये याद रखिए।')
    expect(parts).toHaveLength(3)
  })
  it('splits English on full stops and question marks', () => {
    expect(splitForSpeech('One. Two? Three!')).toEqual(['One.', 'Two?', 'Three!'])
  })
})

describe('real lessons read well', () => {
  const all = LESSONS.flatMap((l) => [...l.model.quiz.flatMap((q) => [q.question, ...q.options]), ...l.model.blocks.map((b) => b.spoken || b.text)])
  it('no spoken text still contains a raw symbol that a speech engine would read badly', () => {
    for (const t of all) {
      const spoken = normalizeForSpeech(t)
      expect(spoken).not.toMatch(/[÷×→₀-₉²³√]/)
      expect(spoken).not.toMatch(/\d\/\d/)
    }
  })
  it('the Hindi lesson is read in Hindi and the English ones in English', () => {
    const hi = LESSONS.find((l) => l.id === 'hindi-sangya')!
    expect(detectLang(hi.model.blocks[1].text, 'en-US')).toBe('hi-IN')
    const en = LESSONS.find((l) => l.id === 'english-tenses')!
    expect(detectLang(en.model.blocks[1].text, 'hi-IN')).toBe('en-IN')
  })
})
