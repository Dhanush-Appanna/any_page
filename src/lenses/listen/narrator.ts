import { spokenText, type Block, type PageModel } from '../../core/pageModel'

/** What the listener hears for one block, with structure announced ("Heading: ..."). */
export function announce(block: Block, model: PageModel, index: number, total: number): string {
  const body = spokenText(block, model)
  switch (block.type) {
    case 'heading':
      return `Heading. ${body}`
    case 'figure':
      return `Diagram. ${body}`
    case 'equation':
      return `Equation. ${body}`
    case 'table':
      return `Table. ${body}`
    case 'handwriting':
      return `Handwritten note. ${body}`
    case 'list':
      return body
    default:
      return index === total - 1 ? `${body}` : body
  }
}

export function summaryText(model: PageModel): string {
  if (!model.summary.length) return 'There is no summary for this page.'
  return `Summary. ${model.summary.map((s, i) => `${i + 1}. ${s}`).join(' ')}`
}

export function termsText(model: PageModel): string {
  if (!model.keyTerms.length) return 'There are no key words on this page.'
  return `Key words. ${model.keyTerms.map((k) => `${k.term}: ${k.definition}`).join(' ')}`
}

export function spellOut(word: string): string {
  return word
    .replace(/[^\p{L}\p{N}]/gu, '')
    .split('')
    .join(', ')
}

export function introText(model: PageModel): string {
  const warn = model.warnings.length ? ` Heads up: ${model.warnings.join(' ')}` : ''
  return `${model.title ? model.title + '.' : 'Here is your page.'}${warn} Hold anywhere on the screen to ask a question. Swipe right for the next part, left to go back, and double tap to pause. Starting now.`
}
