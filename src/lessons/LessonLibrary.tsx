import { useMemo, useState } from 'react'
import type { SavedPage } from '../core/cache'
import { BAND_LABEL, LESSONS, SUBJECTS, filterLessons, lessonToPage, type Band } from '.'

const BANDS = Object.keys(BAND_LABEL) as Band[]

/** Inline lesson browser inside CaptureView — no extra page transition or Back button needed. */
export function LessonLibrary({ onOpen }: { onOpen: (p: SavedPage) => void; onClose?: () => void }) {
  const [subject, setSubject] = useState<string | null>(null)
  const [band, setBand] = useState<Band | null>(null)
  const [query, setQuery] = useState('')
  const items = useMemo(() => filterLessons(LESSONS, { subject, band, query }), [subject, band, query])

  return (
    <div className="library">
      <div className="library-filters">
        <label className="search">
          <span className="sr-only">Search lessons</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search lessons…" />
        </label>
        <label className="band-select">
          <span className="sr-only">Level</span>
          <select value={band ?? ''} onChange={(e) => setBand((e.target.value || null) as Band | null)}>
            <option value="">All levels</option>
            {BANDS.map((b) => (
              <option key={b} value={b}>
                {BAND_LABEL[b]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="subject-chips" role="group" aria-label="Subject">
        <button className="subject-chip" aria-pressed={subject === null} onClick={() => setSubject(null)}>
          All
        </button>
        {SUBJECTS.map((s) => (
          <button key={s} className="subject-chip" aria-pressed={subject === s} onClick={() => setSubject(subject === s ? null : s)}>
            {s}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="no-lessons">
          <p>No lessons match.</p>
          <button
            className="btn"
            onClick={() => {
              setSubject(null)
              setBand(null)
              setQuery('')
            }}
          >
            Reset
          </button>
        </div>
      ) : (
        <ul className="lesson-grid">
          {items.map((l) => (
            <li key={l.id}>
              <button className="lesson-card" data-subject={l.subject} lang={l.language === 'hi' ? 'hi' : undefined} onClick={() => onOpen(lessonToPage(l))}>
                <span className="lesson-subject">{l.subject}</span>
                <span className="lesson-title">{l.title}</span>
                <span className="lesson-meta">
                  {l.level} · {l.minutes} min
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
