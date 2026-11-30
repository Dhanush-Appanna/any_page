import type { Figure } from './pageModel'

export interface Point {
  id: string
  label: string
  x: number // 0..1
  y: number // 0..1
}

/**
 * Lay out a figure's nodes in 0..1 space. Used for the visual concept map (Read lens)
 * and for panning/pitching diagram tones (Listen lens), so what is seen matches what is heard.
 */
export function layoutFigure(fig: Figure): Point[] {
  const n = fig.nodes.length
  if (!n) return []
  if (fig.kind === 'cycle' && n > 2) {
    return fig.nodes.map((node, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2
      return { ...node, x: 0.5 + 0.38 * Math.cos(a), y: 0.5 + 0.38 * Math.sin(a) }
    })
  }
  // Chains/flowcharts: left-to-right, wrapping into a snake pattern after 4 nodes.
  const perRow = Math.min(n, 4)
  const rows = Math.ceil(n / perRow)
  return fig.nodes.map((node, i) => {
    const row = Math.floor(i / perRow)
    const col = i % perRow
    const inRow = Math.min(perRow, n - row * perRow)
    const c = row % 2 === 0 ? col : inRow - 1 - col
    return {
      ...node,
      x: inRow === 1 ? 0.5 : 0.13 + (0.74 * c) / (perRow - 1),
      y: rows === 1 ? 0.5 : 0.15 + (0.7 * row) / (rows - 1),
    }
  })
}
