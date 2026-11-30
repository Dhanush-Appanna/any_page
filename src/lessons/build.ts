import { parsePageModel, type Figure, type PageModel } from '../core/pageModel'

/**
 * Lessons are written in a compact form and turned into the same Page Model the camera produces,
 * so every mode (Listen, Read, Tap, Focus) works on them with no special cases.
 */

export type Band = 'primary' | 'middle' | 'secondary'

export const BAND_LABEL: Record<Band, string> = {
  primary: 'Primary (Classes 1 to 5)',
  middle: 'Middle (Classes 6 to 8)',
  secondary: 'Secondary (Classes 9 to 10)',
}

/** ['h', heading] | ['p', text, spoken?] | ['list', items] | ['eq', text, spoken] | ['fig', figureId, caption] */
export type BlockSrc =
  | readonly ['h', string]
  | readonly ['p', string, string?]
  | readonly ['list', readonly string[]]
  | readonly ['eq', string, string]
  | readonly ['fig', string, string]

export interface FigureSrc {
  id: string
  kind: Figure['kind']
  title: string
  nodes: readonly string[]
  /** 'chain' links each node to the next, 'cycle' also links the last back to the first, or list [from, to, label?] by node index. */
  links?: 'chain' | 'cycle' | readonly (readonly [number, number, string?])[]
  linkLabel?: string
  spoken: string
  alt: string
}

export interface LessonSrc {
  id: string
  subject: string
  title: string
  /** Shown to students, e.g. "Class 6". */
  level: string
  band: Band
  language?: 'en' | 'hi'
  blocks: readonly BlockSrc[]
  figures?: readonly FigureSrc[]
  /** [term, plain definition, emoji] */
  terms: readonly (readonly [string, string, string])[]
  summary: readonly [string, string, string]
  plain: string
  /** [question, four options, index of the correct option, hint, explanation] */
  quiz: readonly (readonly [string, readonly [string, string, string, string], number, string, string])[]
  /** [phrase, plain meaning] for idioms and metaphors that actually appear in the text. */
  figurative?: readonly (readonly [string, string])[]
  /** [question, answer] pairs used for offline voice Q&A. */
  faq?: readonly (readonly [string, string])[]
}

export interface Lesson {
  id: string
  subject: string
  title: string
  level: string
  band: Band
  language: 'en' | 'hi'
  /** Rough time in minutes, including the quiz. */
  minutes: number
  /** One sentence for the library card. */
  teaser: string
  model: PageModel
}

function buildFigure(f: FigureSrc, idPrefix: string) {
  const nodes = f.nodes.map((label, i) => ({ id: `n${i + 1}`, label }))
  let edges: { from: string; to: string; label: string }[] = []
  if (f.links === 'chain' || f.links === 'cycle') {
    for (let i = 0; i < nodes.length - 1; i++) edges.push({ from: nodes[i].id, to: nodes[i + 1].id, label: f.linkLabel ?? '' })
    if (f.links === 'cycle' && nodes.length > 2) edges.push({ from: nodes[nodes.length - 1].id, to: nodes[0].id, label: f.linkLabel ?? '' })
  } else if (f.links) {
    edges = f.links.map(([a, b, label]) => ({ from: nodes[a].id, to: nodes[b].id, label: label ?? '' }))
  }
  return {
    id: `${idPrefix}${f.id}`,
    kind: f.kind,
    title: f.title,
    nodes,
    edges,
    spokenDescription: f.spoken,
    altText: f.alt,
    confidence: 1,
  }
}

export function buildLesson(src: LessonSrc): Lesson {
  const language = src.language ?? 'en'
  const idPrefix = `${src.id}-`
  const blocks = src.blocks.map((b, i) => {
    const id = `b${i + 1}`
    switch (b[0]) {
      case 'h':
        return { id, type: 'heading', text: b[1], spoken: '' }
      case 'p':
        return { id, type: 'paragraph', text: b[1], spoken: b[2] ?? '' }
      case 'list':
        return { id, type: 'list', text: b[1].join('\n'), spoken: '' }
      case 'eq':
        return { id, type: 'equation', text: b[1], spoken: b[2] }
      case 'fig':
        return { id, type: 'figure', text: b[2], spoken: '', figureId: `${idPrefix}${b[1]}` }
    }
  })

  const raw = {
    title: src.title,
    subject: src.subject,
    language,
    readingLevel: src.level,
    blocks,
    figures: (src.figures ?? []).map((f) => buildFigure(f, idPrefix)),
    keyTerms: src.terms.map(([term, definition, emoji]) => ({ term, definition, emoji })),
    summary: [...src.summary],
    plainLanguage: src.plain,
    quiz: src.quiz.map(([question, options, correctIndex, hint, explanation]) => ({ question, options: [...options], correctIndex, hint, explanation })),
    figurative: (src.figurative ?? []).map(([phrase, meaning]) => ({ phrase, meaning })),
    faq: (src.faq ?? []).map(([question, answer]) => ({ question, answer })),
    warnings: [] as string[],
  }
  const model = parsePageModel(raw)

  const firstPara = src.blocks.find((b) => b[0] === 'p')
  const teaser = (firstPara ? firstPara[1] : src.title).split(/(?<=[.!?।])\s/)[0]
  const words = model.blocks.reduce((n, b) => n + b.text.split(/\s+/).filter(Boolean).length, 0)
  return {
    id: src.id,
    subject: src.subject,
    title: src.title,
    level: src.level,
    band: src.band,
    language,
    // Reading time plus about half a minute per quiz question.
    minutes: Math.max(3, Math.round(words / 110 + model.quiz.length * 0.5)),
    teaser,
    model,
  }
}
