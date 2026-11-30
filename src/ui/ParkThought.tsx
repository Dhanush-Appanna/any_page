import { useEffect, useId, useRef, useState } from 'react'
import { parkedStore, useParked, MAX_LENGTH } from '../shared/parked'
import { I } from './Icons'

/** A small box to write a thought down and put it aside. It stays open so several thoughts can be parked in a row. */
export function ParkInput({ label = 'Park a thought for later', onClose, autoFocus = true }: { label?: string; onClose?: () => void; autoFocus?: boolean }) {
  const id = useId()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const count = useParked().length

  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [autoFocus])

  const park = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    parkedStore.add(text)
    setText('')
    setStatus('Parked. You will see it again at the end of this page.')
    input.current?.focus()
  }

  return (
    <form className="park" onSubmit={park}>
      <label htmlFor={id} className="park-label">
        {label}
        <small>Write it down so you do not have to hold it in your head. It stays on this device only.</small>
      </label>
      <div className="park-row">
        <input
          ref={input}
          id={id}
          className="park-input"
          type="text"
          value={text}
          maxLength={MAX_LENGTH}
          placeholder="For example: ask about the trip"
          onChange={(e) => {
            setText(e.target.value)
            if (status) setStatus('')
          }}
        />
        <button className="btn btn-primary" type="submit" disabled={!text.trim()}>
          <I n="pin" /> Park it
        </button>
      </div>
      <div className="park-foot">
        <p className="park-status" role="status" aria-live="polite">
          {status || (count > 0 ? `${count} ${count === 1 ? 'thought' : 'thoughts'} parked.` : '')}
        </p>
        {onClose && (
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </form>
  )
}

/** The parked thoughts, shown at the end of a page so nothing is lost. */
export function ParkedList() {
  const items = useParked()
  if (!items.length) return null
  return (
    <section className="parked" aria-labelledby="parked-title">
      <h2 id="parked-title">
        <I n="pin" /> Thoughts you parked
      </h2>
      <p className="muted">Here they are. Deal with any of them now, or later.</p>
      <ul>
        {items.map((t) => (
          <li key={t.id}>
            <span>{t.text}</span>
            <button className="btn btn-ghost" onClick={() => parkedStore.remove(t.id)} aria-label={`Done with: ${t.text}`}>
              <I n="check" /> Done
            </button>
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <button className="linkish" onClick={() => parkedStore.clear()}>
          Clear them all
        </button>
      )}
    </section>
  )
}
