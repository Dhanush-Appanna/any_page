import { z } from 'zod'

/**
 * The Page Model: the single structured understanding of a photographed page.
 * Every lens (Listen / Read / Tap) renders from this and nothing else.
 *
 * Parsing is deliberately forgiving (defaults + catch) because model output can be
 * slightly off; we would rather show a partial page than crash in front of a student.
 */

const str = z.string().catch('')
const strList = z.array(z.string()).catch([])

export const BlockSchema = z.object({
  id: z.string().catch(''),
  type: z
    .enum(['heading', 'paragraph', 'list', 'equation', 'table', 'figure', 'handwriting'])
    .catch('paragraph'),
  /** Text as printed (list items joined by newline). For figure blocks: caption if any. */
  text: str,
  /** How it should sound aloud (equations, abbreviations, tables). Falls back to `text`. */
  spoken: str,
  /** For figure blocks: id of the entry in `figures`. */
  figureId: z.string().optional().catch(undefined),
})

export const FigureSchema = z.object({
  id: z.string().catch(''),
  kind: z
    .enum(['food-chain', 'cycle', 'labeled-diagram', 'flowchart', 'graph', 'map', 'table', 'other'])
    .catch('other'),
  title: str,
  nodes: z
    .array(z.object({ id: z.string(), label: z.string() }))
    .catch([]),
  edges: z
    .array(z.object({ from: z.string(), to: z.string(), label: z.string().catch('') }))
    .catch([]),
  /** A description written to be heard, in a sensible order. */
  spokenDescription: str,
  /** Short alt text. */
  altText: str,
  confidence: z.number().min(0).max(1).catch(0.7),
})

export const KeyTermSchema = z.object({
  term: z.string(),
  definition: z.string().catch(''),
  /** One emoji that pictures the term (Focus / Easy Read lens). */
  emoji: z.string().optional().catch(undefined),
})

export const QuizQuestionSchema = z.object({
  question: z.string(),
  options: z.array(z.string()).min(2).max(4),
  correctIndex: z.number().int().min(0),
  hint: str,
  explanation: str,
})

export const FaqSchema = z.object({ question: z.string(), answer: z.string() })

export const FigurativeSchema = z.object({ phrase: z.string(), meaning: z.string().catch('') })

export const PageModelSchema = z.object({
  title: str,
  subject: str,
  language: z.string().catch('en'),
  readingLevel: str,
  blocks: z.array(BlockSchema).catch([]),
  figures: z.array(FigureSchema).catch([]),
  keyTerms: z.array(KeyTermSchema).catch([]),
  summary: strList,
  plainLanguage: str,
  quiz: z
    .array(QuizQuestionSchema)
    .catch([])
    .transform((qs) => qs.filter((q) => q.correctIndex < q.options.length)),
  /** Idioms, metaphors and other non-literal phrases on the page, each with a plain meaning (autism-friendly language support). */
  figurative: z.array(FigurativeSchema).catch([]),
  /** Optional ready-made answers (bundled demo pages) used when the AI cannot be reached. */
  faq: z.array(FaqSchema).catch([]),
  warnings: strList,
})

export type Block = z.infer<typeof BlockSchema>
export type Figure = z.infer<typeof FigureSchema>
export type KeyTerm = z.infer<typeof KeyTermSchema>
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>
export type Figurative = z.infer<typeof FigurativeSchema>
export type PageModel = z.infer<typeof PageModelSchema>

/** Parse raw model output (string or object) into a normalized PageModel. */
export function parsePageModel(raw: unknown): PageModel {
  let value: unknown = raw
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
    value = JSON.parse(cleaned)
  }
  const model = PageModelSchema.parse(value)
  // Guarantee stable block ids and that figure blocks point at real figures.
  model.blocks.forEach((b, i) => {
    if (!b.id) b.id = `b${i + 1}`
  })
  model.figures.forEach((f, i) => {
    if (!f.id) f.id = `f${i + 1}`
  })
  return model
}

/** What a block sounds like when read aloud. */
export function spokenText(block: Block, model: PageModel): string {
  if (block.type === 'figure') {
    const fig = model.figures.find((f) => f.id === block.figureId) ?? model.figures[0]
    if (fig) return fig.spokenDescription || fig.altText || block.text
  }
  return block.spoken || block.text
}

/** Removes a printed bullet or item number ("• ", "- ", "2. ", "3) ") but keeps numbers that are part of the text ("1947: Independence", "3/4 is a fraction", "-5 is negative"). */
export function stripBullet(line: string): string {
  return line.trim().replace(/^(?:[•·▪◦*]\s*|[-–—]\s+|\d{1,2}[.)]\s+)/, '').trim()
}
