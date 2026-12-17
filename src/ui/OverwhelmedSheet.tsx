import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { usePrefs } from '../shared/prefs'
import { stopSpeaking } from '../shared/speech'
import { overwhelmContext, simplerPatch } from './overwhelm'
import { GROUNDING_STEPS } from './grounding'
import { I } from './Icons'
import { withBase } from '../site/base'

const PHASES = [
  { label: 'Breathe in', grow: true },
  { label: 'Hold', grow: true },
  { label: 'Breathe out', grow: false },
  { label: 'Hold', grow: false },
] as const
const PHASE_SECONDS = 4

/** A slow 4-4-4-4 breathing guide. It uses words and numbers as well as the growing circle, and the circle stays still in Calm mode. */
function Breathing({ onStop }: { onStop: () => void }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 1000)
    return () => window.clearInterval(t)
  }, [])
  const phase = PHASES[Math.floor(tick / PHASE_SECONDS) % PHASES.length]
  const count = PHASE_SECONDS - (tick % PHASE_SECONDS)
  return (
    <div className="breathe">
      <div className={`breathe-circle${phase.grow ? ' grow' : ''}`} aria-hidden="true">
        <span>{count}</span>
      </div>
      <p className="breathe-label" role="status" aria-live="off">
        {phase.label}
      </p>
      <button className="btn" onClick={onStop}>
        Stop breathing guide
      </button>
    </div>
  )
}

/** "5-4-3-2-1": notice things around you, one sense at a time. The student moves on when they choose; there is no timer. */
function Grounding({ onStop }: { onStop: () => void }) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLParagraphElement>(null)
  useEffect(() => heading.current?.focus(), [step])
  const s = GROUNDING_STEPS[step]
  return (
    <div className="ground">
      {s ? (
        <>
          <p className="ground-count" aria-hidden="true">
            {s.count}
          </p>
          <p ref={heading} tabIndex={-1} className="ground-text">
            {s.text}
          </p>
          <p className="muted">You can say them in your head. Take as long as you like.</p>
          <div className="ow-actions">
            <button className="btn btn-primary" onClick={() => setStep((n) => n + 1)}>
              {step + 1 < GROUNDING_STEPS.length ? 'Next' : 'Finish'}
            </button>
            <button className="btn" onClick={onStop}>
              Stop
            </button>
          </div>
        </>
      ) : (
        <>
          <p ref={heading} tabIndex={-1} className="ground-text">
            That is all five. Take your time before you go back.
          </p>
          <button className="btn" onClick={onStop}>
            Close this
          </button>
        </>
      )}
    </div>
  )
}

/**
 * The "Too much?" sheet. It never judges. It shrinks everything to one thing, and offers calmer settings
 * (reversible), a breathing break, skipping the step, or simply carrying on.
 */
export function OverwhelmedSheet({ onClose }: { onClose: () => void }) {
  const ctx = useSyncExternalStore(overwhelmContext.subscribe, overwhelmContext.get)
  const prefs = usePrefs()
  const [undo, setUndo] = useState<ReturnType<typeof simplerPatch>['undo'] | null>(null)
  const [breathing, setBreathing] = useState(false)
  const [grounding, setGrounding] = useState(false)
  // Overload guidance says to avoid questions and instructions at first. So the sheet opens on a quiet screen that asks for nothing,
  // and only shows options when the student chooses to.
  const [stage, setStage] = useState<'rest' | 'options'>('rest')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    stopSpeaking()
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  function simplify() {
    const { patch, undo: back } = simplerPatch(usePrefs.getState())
    setUndo(back)
    prefs.set(patch)
  }
  function putBack() {
    if (undo) prefs.set(undo)
    setUndo(null)
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div ref={ref} className="dialog ow" role="dialog" aria-modal="true" aria-labelledby="ow-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        {stage === 'rest' ? (
          <div className="ow-rest visual-blend-card">
            <img src={withBase('/images/calm-breathe.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
            <div className="blend-panel-scrim" aria-hidden="true" />
            <div className="blend-copy">
              <h2 id="ow-title">Take a breath.</h2>
              <p className="ow-lede">Everything is paused.</p>
              <div className="ow-actions">
                <button className="btn" onClick={() => setStage('options')}>
                  Options
                </button>
                <button className="btn btn-ghost" onClick={onClose}>
                  Back
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
        <h2 id="ow-title">Pause options</h2>

        {ctx && ctx.text && (
          <div className="ow-one">
            <span>This step</span>
            <p>{ctx.text}</p>
          </div>
        )}

        <div className="ow-actions">
          {undo ? (
            <button className="btn" onClick={putBack}>
              <I n="back" /> Undo simpler mode
            </button>
          ) : (
            <button className="btn btn-primary" onClick={simplify}>
              Make simpler
            </button>
          )}
          <button
            className="btn"
            aria-pressed={breathing}
            onClick={() => {
              setGrounding(false)
              setBreathing((v) => !v)
            }}
          >
            Breathing
          </button>
          <button
            className="btn"
            aria-pressed={grounding}
            onClick={() => {
              setBreathing(false)
              setGrounding((v) => !v)
            }}
          >
            5-4-3-2-1
          </button>
          {ctx?.skip && (
            <button
              className="btn"
              onClick={() => {
                ctx.skip?.()
                onClose()
              }}
            >
              Skip step
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Back
          </button>
        </div>

        {undo && (
          <p className="ow-note" role="status">
            Simpler mode is on.
          </p>
        )}
        {breathing && <Breathing onStop={() => setBreathing(false)} />}
        {grounding && <Grounding onStop={() => setGrounding(false)} />}

        <p className="ow-note">If you feel upset or unsafe, tell a trusted adult.</p>
          </>
        )}
      </div>
    </div>
  )
}
