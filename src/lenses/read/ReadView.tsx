import { useEffect, useMemo, useRef, useState } from 'react'
import type { SavedPage } from '../../core/cache'
import { stripBullet, type Block } from '../../core/pageModel'
import { processPhoto } from '../../core/pipeline'
import { usePrefs } from '../../shared/prefs'
import { useDialog } from '../../shared/dialog'
import { useVisualAlert } from '../../ui/VisualAlert'
import { ConceptMap } from './ConceptMap'
import { buildTerms, highlightTerms, type TermLike } from './highlight'
import { newLines, pageLines } from './liveClass'
import { withBase } from '../../site/base'

interface FeedItem {
  at: string
  lines: string[]
}

export function ReadView({ page }: { page: SavedPage }) {
  const model = page.model
  const { textScale, plainLanguage, lang } = usePrefs()
  const setPrefs = usePrefs((s) => s.set)
  const { notify, node: alertNode } = useVisualAlert()
  const [term, setTerm] = useState<TermLike | null>(null)
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [live, setLive] = useState(false)
  const [busy, setBusy] = useState(false)
  const baseline = useRef<string[]>(pageLines(model))

  useEffect(() => {
    if (model.warnings.length) notify(model.warnings.join(' '), 'warn')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const plainParagraphs = useMemo(
    () => model.plainLanguage.split(/(?<=[.!?।॥])\s+/).reduce<string[]>((acc, s, i) => (i % 2 ? (acc[acc.length - 1] += ' ' + s, acc) : (acc.push(s), acc)), []),
    [model.plainLanguage],
  )

  async function snapAgain(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try {
      const next = await processPhoto(f, lang)
      const lines = pageLines(next.model)
      const fresh = newLines(baseline.current, lines)
      baseline.current = [...baseline.current, ...fresh]
      if (fresh.length) {
        setFeed((prev) => [{ at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), lines: fresh }, ...prev])
        notify(`${fresh.length} new ${fresh.length === 1 ? 'line' : 'lines'} on the board.`)
      } else notify('Nothing new on the board.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not read the board.', 'warn')
    } finally {
      setBusy(false)
    }
  }

  // Key words, plus idioms and metaphors with plain meanings when the student turned that on in Settings.
  const literalHelp = usePrefs((s) => s.literalHelp)
  const allTerms: TermLike[] = buildTerms(model.keyTerms, model.figurative, literalHelp)

  const renderText = (text: string) =>
    highlightTerms(text, allTerms).map((s, i) =>
      s.term ? (
        <button key={i} className={`term${s.term.figurative ? ' fig' : ''}`} onClick={() => setTerm(s.term!)} aria-label={`${s.text}: ${s.term.figurative ? 'not literal' : 'key word'}. Show meaning.`}>
          {s.text}
        </button>
      ) : (
        <span key={i}>{s.text}</span>
      ),
    )

  const renderBlock = (b: Block) => {
    switch (b.type) {
      case 'heading':
        return <h2 key={b.id}>{renderText(b.text)}</h2>
      case 'list':
        return (
          <ul key={b.id}>
            {b.text.split('\n').map((li, i) => (
              <li key={i}>{renderText(stripBullet(li))}</li>
            ))}
          </ul>
        )
      case 'equation':
        return (
          <p key={b.id} className="equation">
            {b.text}
          </p>
        )
      case 'figure': {
        const fig = model.figures.find((f) => f.id === b.figureId) ?? model.figures[0]
        return fig ? <ConceptMap key={b.id} figure={fig} /> : <p key={b.id}>{b.text}</p>
      }
      case 'handwriting':
        return (
          <p key={b.id} className="handwriting">
            {renderText(b.text)}
          </p>
        )
      default:
        return <p key={b.id}>{renderText(b.text)}</p>
    }
  }

  return (
    <section className="read" aria-label="Read mode">
      {alertNode}

      <div className="toolbar" role="toolbar" aria-label="Reading options">
        <button className="btn" onClick={() => setPrefs({ textScale: Math.max(0.85, +(textScale - 0.15).toFixed(2)) })} aria-label="Smaller text">
          A−
        </button>
        <button className="btn" onClick={() => setPrefs({ textScale: Math.min(1.75, +(textScale + 0.15).toFixed(2)) })} aria-label="Bigger text">
          A+
        </button>
        <button className="btn" aria-pressed={plainLanguage} onClick={() => setPrefs({ plainLanguage: !plainLanguage })}>
          Simple
        </button>
        <button className="btn" aria-pressed={live} onClick={() => setLive((v) => !v)}>
          Live board
        </button>
      </div>


      {live && (
        <div className="live-panel">
          <h2>Live board</h2>
          <p className="muted">Snap board again to show new lines.</p>
          <label className="btn btn-primary">
            {busy ? 'Reading…' : 'Snap board'}
            <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={snapAgain} />
          </label>
          {feed.map((f, i) => (
            <div className="feed-item" key={i}>
              <span className="feed-time">{f.at}</span>
              <ul>
                {f.lines.map((l, j) => (
                  <li key={j}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <article className="page-text">
        <div className="read-hero visual-blend-panel">
          <img src={withBase('/images/mode-read.jpg')} alt="" className="blend-bg" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="read-hero-text">
            {model.subject && <p className="chip">{model.subject}</p>}
            <h1>{model.title || 'Your page'}</h1>
          </div>
        </div>

        {model.summary.length > 0 && (
          <aside className="summary-card" aria-label="Summary">
            <h2>Summary</h2>
            <ul>
              {model.summary.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </aside>
        )}

        {plainLanguage ? (
          <>
            {plainParagraphs.map((p, i) => (
              <p key={i} className="plain">
                {renderText(p)}
              </p>
            ))}
            {model.figures.map((f) => (
              <ConceptMap key={f.id} figure={f} />
            ))}
          </>
        ) : (
          model.blocks.map(renderBlock)
        )}

        {model.keyTerms.length > 0 && (
          <section className="glossary" aria-label="Key words">
            <h2>Key words</h2>
            <dl>
              {model.keyTerms.map((k) => (
                <div key={k.term}>
                  <dt>
                    {k.emoji && <span aria-hidden="true">{k.emoji} </span>}
                    {k.term}
                  </dt>
                  <dd>{k.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </article>

      {term && <TermSheet term={term} onClose={() => setTerm(null)} />}
    </section>
  )
}

function TermSheet({ term, onClose }: { term: TermLike; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDialog(ref, onClose)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={`Meaning of ${term.term}`} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <h2>{term.figurative ? `Not literal: “${term.term}”` : term.term}</h2>
        <p>{term.definition}</p>
        <button className="btn btn-primary" onClick={onClose} data-autofocus>
          Got it
        </button>
      </div>
    </div>
  )
}
