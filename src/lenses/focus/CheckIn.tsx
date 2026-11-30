import { useEffect, useRef, useState } from 'react'
import { FEELINGS, checkInPlan, type CheckInContext, type Feeling, type NextId, type TweakId } from '../../shared/feelings'
import { ParkInput } from '../../ui/ParkThought'

/**
 * "How are you right now?" Shown before a page (once per visit) when the check-in is turned on, or any time from Reading tools.
 * The answer only changes what is offered next. It is not saved or sent anywhere.
 */
export function CheckIn({
  ctx,
  parkAvailable,
  onTweak,
  onNext,
}: {
  ctx: CheckInContext
  parkAvailable: boolean
  onTweak: (id: Exclude<TweakId, 'park'>) => void
  onNext: (id: NextId | 'usual') => void
}) {
  const [feeling, setFeeling] = useState<Feeling | null>(null)
  const [done, setDone] = useState<Set<TweakId>>(new Set())
  const [parkOpen, setParkOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const plan = feeling ? checkInPlan(feeling, ctx) : null

  // Move focus to the reply, so screen-reader and keyboard users land on it.
  useEffect(() => {
    if (feeling) heading.current?.focus()
  }, [feeling])

  useEffect(() => {
    if (plan?.immediate) onNext('usual')
  }, [plan?.immediate, onNext])

  if (!plan) {
    return (
      <div className="focus-card checkin">
        <h2>How are you?</h2>
        <p className="muted">Stays private on your device.</p>
        <div className="feel-grid" role="group" aria-label="How are you right now?">
          {FEELINGS.map((f) => (
            <button key={f.id} className="feel" onClick={() => setFeeling(f.id)}>
              <span className="feel-emoji" aria-hidden="true">
                {f.emoji}
              </span>
              <span className="feel-label">{f.label}</span>
            </button>
          ))}
        </div>
        <button className="linkish" onClick={() => onNext('usual')}>
          Skip
        </button>
      </div>
    )
  }

  if (plan.immediate) return null

  const tweaks = plan.tweaks.filter((t) => t.id !== 'park' || parkAvailable)
  const lastDone = [...done].pop()

  return (
    <div className="focus-card checkin">
      <h2 ref={heading} tabIndex={-1}>
        {plan.title}
      </h2>
      {plan.lines.map((l) => (
        <p key={l}>{l}</p>
      ))}

      {tweaks.length > 0 && (
        <div className="tweaks">
          {tweaks.map((t) =>
            t.id === 'park' ? (
              <button key={t.id} className="btn" aria-expanded={parkOpen} onClick={() => setParkOpen((v) => !v)}>
                {t.label}
              </button>
            ) : (
              <button
                key={t.id}
                className="btn tweak"
                aria-pressed={done.has(t.id)}
                disabled={done.has(t.id)}
                onClick={() => {
                  onTweak(t.id as Exclude<TweakId, 'park'>)
                  setDone((d) => new Set(d).add(t.id))
                }}
              >
                {done.has(t.id) ? '✓ ' : ''}
                {t.label}
              </button>
            ),
          )}
        </div>
      )}
      {parkOpen && <ParkInput label={tweaks.find((t) => t.id === 'park')?.label} onClose={() => setParkOpen(false)} />}
      <p className="tweak-status" role="status" aria-live="polite">
        {lastDone ? plan.tweaks.find((t) => t.id === lastDone)?.done : ''}
      </p>

      <div className="choices-col">
        {plan.next.map((n) => (
          <button key={n.id} className={`btn big${n.primary ? ' btn-primary' : ''}`} onClick={() => onNext(n.id)}>
            {n.label}
          </button>
        ))}
      </div>
      <button className="linkish" onClick={() => setFeeling(null)}>
        Pick a different feeling
      </button>
    </div>
  )
}
