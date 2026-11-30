import { spokenText, type PageModel } from './pageModel'

/** One small, self-contained step of a page (Focus lens). */
export interface Chunk {
  id: string
  kind: 'text' | 'list' | 'figure' | 'equation' | 'heading'
  /** Section heading this chunk sits under, if any. */
  title: string
  text: string
  /** What is read aloud (differs from text for equations and figures). */
  spoken: string
  figureId?: string
}

const MAX_CHARS = 240
const MAX_SENTENCES = 2
const LIST_ITEMS = 3

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?।॥])\s+/)
    .filter(Boolean)
}

/** Group sentences into small pieces: at most `maxSentences` and roughly `maxChars` characters. */
export function groupSentences(sentences: string[], maxSentences = MAX_SENTENCES, maxChars = MAX_CHARS): string[] {
  const out: string[] = []
  let cur: string[] = []
  for (const s of sentences) {
    const next = [...cur, s]
    if (cur.length && (next.length > maxSentences || next.join(' ').length > maxChars)) {
      out.push(cur.join(' '))
      cur = [s]
    } else cur = next
  }
  if (cur.length) out.push(cur.join(' '))
  return out
}

/** Break a page into short steps. Headings become the title of the steps that follow. */
export function chunkPage(model: PageModel, opts: { sentencesPerStep?: number } = {}): Chunk[] {
  const perStep = Math.max(1, Math.min(3, opts.sentencesPerStep ?? MAX_SENTENCES))
  const maxChars = perStep === 1 ? 220 : perStep === 2 ? MAX_CHARS : 380
  const chunks: Chunk[] = []
  let title = ''
  let pendingHeading = false
  const push = (c: Omit<Chunk, 'id' | 'title'>) => {
    chunks.push({ ...c, id: `c${chunks.length + 1}`, title })
    pendingHeading = false
  }

  for (const b of model.blocks) {
    if (b.type === 'heading') {
      if (pendingHeading) push({ kind: 'heading', text: title, spoken: title }) // heading with nothing under it
      title = b.text
      pendingHeading = true
    } else if (b.type === 'figure') {
      push({ kind: 'figure', text: b.text, spoken: spokenText(b, model), figureId: b.figureId })
    } else if (b.type === 'equation') {
      push({ kind: 'equation', text: b.text, spoken: b.spoken || b.text })
    } else if (b.type === 'list') {
      const items = b.text.split('\n').map((i) => i.replace(/^[•\-\d.\s]+/, '').trim()).filter(Boolean)
      for (let i = 0; i < items.length; i += LIST_ITEMS) {
        const group = items.slice(i, i + LIST_ITEMS)
        push({ kind: 'list', text: group.join('\n'), spoken: group.join('. ') + '.' })
      }
    } else {
      for (const piece of groupSentences(splitSentences(b.spoken || b.text), perStep, maxChars)) push({ kind: 'text', text: piece, spoken: piece })
    }
  }
  if (pendingHeading) push({ kind: 'heading', text: title, spoken: title })
  return chunks
}

/** Easy Read: one short sentence per step from the page's simplified text, then the diagrams. */
export function chunkEasyRead(model: PageModel): Chunk[] {
  const chunks: Chunk[] = splitSentences(model.plainLanguage).map((s, i) => ({
    id: `e${i + 1}`,
    kind: 'text',
    title: model.title,
    text: s,
    spoken: s,
  }))
  model.figures.forEach((f) =>
    chunks.push({
      id: `ef-${f.id}`,
      kind: 'figure',
      title: model.title,
      text: f.title,
      spoken: f.spokenDescription || f.altText,
      figureId: f.id,
    }),
  )
  return chunks.length ? chunks : chunkPage(model)
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length

/** Rough time to work through the steps: about 120 words a minute plus a few seconds per step to think. Never below one minute. */
export function estimateMinutes(chunks: Chunk[]): number {
  const words = chunks.reduce((n, c) => n + wordCount(c.text), 0)
  const seconds = (words / 120) * 60 + chunks.length * 12
  return Math.max(1, Math.round(seconds / 60))
}

/** Short, calm label for a step, used on the visual schedule. */
export function kindLabel(c: Chunk): string {
  if (c.kind === 'figure') return 'Picture'
  if (c.kind === 'list') return 'List'
  if (c.kind === 'equation') return 'Equation'
  if (c.kind === 'heading') return 'Title'
  return 'Read'
}

/** "What comes next", worded so there are no surprises. */
export function nextPreview(chunks: Chunk[], index: number, hasQuiz: boolean): string {
  const next = chunks[index + 1]
  if (!next) return hasQuiz ? 'That is the last step. After it you can try the quiz, or stop.' : 'That is the last step. Then you are done.'
  if (next.kind === 'figure') return `Next: a picture${next.text ? ` (${next.text})` : ''}.`
  if (next.kind === 'list') return 'Next: a short list.'
  if (next.kind === 'equation') return 'Next: an equation.'
  const words = next.text.replace(/\s+/g, ' ').trim().split(' ')
  return `Next: ${words.slice(0, 8).join(' ')}${words.length > 8 ? '…' : ''}`
}
