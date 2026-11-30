import type { PageModel } from '../../core/pageModel'

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()

function jaccard(a: string, b: string): number {
  const A = new Set(a.split(' '))
  const B = new Set(b.split(' '))
  let inter = 0
  for (const w of A) if (B.has(w)) inter++
  return inter / (A.size + B.size - inter || 1)
}

/** Text lines on a page, one per block line (used to compare two snapshots of the same whiteboard). */
export function pageLines(model: PageModel): string[] {
  return model.blocks
    .flatMap((b) => (b.type === 'figure' ? [b.text] : b.text.split('\n')))
    .map((l) => l.trim())
    .filter(Boolean)
}

/** Lines in `next` that were not already in `prev` (tolerant to small re-reading differences). */
export function newLines(prev: string[], next: string[]): string[] {
  const prevN = prev.map(norm)
  return next.filter((line) => {
    const n = norm(line)
    return n && !prevN.some((p) => p === n || jaccard(p, n) >= 0.8)
  })
}
