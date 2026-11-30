import type { Figure } from '../../core/pageModel'
import { layoutFigure } from '../../core/layout'

const W = 640
const NODE_W = 132
const NODE_H = 56

/** Auto-laid-out diagram drawn from the Page Model's nodes and edges; it animates in step by step. */
export function ConceptMap({ figure }: { figure: Figure }) {
  const pts = layoutFigure(figure)
  if (!pts.length) return null
  const rows = new Set(pts.map((p) => p.y)).size
  const H = figure.kind === 'cycle' ? 420 : Math.max(150, rows * 120 + 30)
  const at = (id: string) => {
    const p = pts.find((q) => q.id === id)
    return p ? { x: p.x * W, y: p.y * H } : null
  }

  /** Point where the ray from `from` toward `to` leaves the node rectangle around `from`. */
  const edgePoint = (from: { x: number; y: number }, to: { x: number; y: number }, gap = 6) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const tx = dx ? NODE_W / 2 / Math.abs(dx) : Infinity
    const ty = dy ? NODE_H / 2 / Math.abs(dy) : Infinity
    const t = Math.min(tx, ty)
    const len = Math.hypot(dx, dy) || 1
    return { x: from.x + dx * t + (dx / len) * gap, y: from.y + dy * t + (dy / len) * gap }
  }

  return (
    <figure className="concept">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={figure.altText || figure.title}>
        <defs>
          <marker id={`arrow-${figure.id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" className="arrowhead" />
          </marker>
        </defs>
        {figure.edges.map((e, i) => {
          const a = at(e.from)
          const b = at(e.to)
          if (!a || !b) return null
          const p1 = edgePoint(a, b)
          const p2 = edgePoint(b, a)
          return (
            <g key={i} className="cm-edge" style={{ animationDelay: `${i * 0.35 + 0.2}s` }}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} markerEnd={`url(#arrow-${figure.id})`} />
              {e.label && (
                <text
                  x={(p1.x + p2.x) / 2}
                  y={Math.abs(p2.y - p1.y) < 4 ? p1.y - NODE_H / 2 - 8 : (p1.y + p2.y) / 2 - 8}
                  textAnchor="middle"
                  className="cm-edge-label"
                >
                  {e.label}
                </text>
              )}
            </g>
          )
        })}
        {pts.map((p, i) => (
          <g key={p.id} className="cm-node" style={{ animationDelay: `${i * 0.35}s` }} transform={`translate(${p.x * W - NODE_W / 2} ${p.y * H - NODE_H / 2})`}>
            <rect width={NODE_W} height={NODE_H} rx={NODE_H / 2} />
            <text x={NODE_W / 2} y={NODE_H / 2 + 6} textAnchor="middle">
              {p.label.length > 16 ? p.label.slice(0, 15) + '…' : p.label}
            </text>
          </g>
        ))}
      </svg>
      {figure.title && <figcaption>{figure.title}</figcaption>}
    </figure>
  )
}
