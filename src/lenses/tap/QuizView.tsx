import { lazy, Suspense, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { SavedPage } from '../../core/cache'
import { isDialogOpen } from '../../shared/dialog'
import { usePrefs } from '../../shared/prefs'
import { listen, speak, stopSpeaking, sttSupported, type Listener } from '../../shared/speech'
import { parseAnswer } from '../../shared/commands'
import { haptic } from '../../shared/haptics'
import { initQuiz, quizReducer } from './quizState'
import { I } from '../../ui/Icons'
import { withBase } from '../../site/base'

const LETTERS = ['A', 'B', 'C', 'D']
const SignCamera = lazy(() => import('../../sign/SignCamera').then((m) => ({ default: m.SignCamera })))

export function QuizView({ page, onNewPage }: { page: SavedPage; onNewPage: () => void }) {
  const all = page.model.quiz
  const lang = usePrefs((s) => s.lang)
  const maxAttempts = usePrefs((s) => s.maxAttempts)
  const showHints = usePrefs((s) => s.showHints)
  const voiceInput = usePrefs((s) => s.voiceInput)
  // "Steady taps": a tap only picks an answer; a separate Check button confirms it. Helps with tics, tremors and quick fingers.
  const steadyTaps = usePrefs((s) => s.steadyTaps)
  const [picked, setPicked] = useState<number | null>(null)
  const [s, dispatch] = useReducer(quizReducer, all, (qs) => initQuiz(qs, maxAttempts))
  const [scan, setScan] = useState(false)
  const [focus, setFocus] = useState(0)
  const [heard, setHeard] = useState('')
  const [listening, setListening] = useState(false)
  const [signing, setSigning] = useState(false)

  const q = s.questions[s.pos]

  useEffect(() => {
    dispatch({ type: 'setAttempts', maxAttempts })
  }, [maxAttempts])

  // Reset scan focus and cancel speech for each new question.
  useEffect(() => {
    stopSpeaking()
    setFocus(0)
    setHeard('')
    setPicked(null)
  }, [s.pos, s.finished])

  const choose = useCallback(
    (i: number) => {
      if (!q) return
      setPicked(null)
      dispatch({ type: 'choose', option: i })
      if (i === q.correctIndex) haptic.success()
      else haptic.gentle()
    },
    [q],
  )
  /** A tap or a number key: with steady taps on it only selects, otherwise it answers straight away. */
  const tapAnswer = useCallback((i: number) => (steadyTaps ? setPicked(i) : choose(i)), [steadyTaps, choose])

  const nextFocus = useCallback(() => {
    if (!q) return
    const open = q.options.map((_, i) => i).filter((i) => !s.wrong.includes(i))
    if (!open.length) return
    setFocus((f) => open[(open.indexOf(f) + 1) % open.length] ?? open[0])
  }, [q, s.wrong])

  const chooseFocused = useCallback(() => {
    if (s.settled) dispatch({ type: 'next' })
    else choose(focus)
  }, [choose, focus, s.settled])

  // Keyboard / external switch: 1-4 or A-D choose; in scan mode Space steps and Enter selects.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      // Ctrl+C is "copy", not answer C; and a dialog on top has the keyboard.
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isDialogOpen()) return
      if (!q || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return
      const k = e.key.toLowerCase()
      const digit = '1234'.indexOf(k)
      const letter = 'abcd'.indexOf(k)
      const idx = digit >= 0 ? digit : letter
      if (idx >= 0 && idx < q.options.length && !scan) return tapAnswer(idx)
      if (!scan && steadyTaps && picked !== null && k === 'enter' && target.tagName !== 'BUTTON') {
        e.preventDefault()
        return choose(picked)
      }
      if (scan && (k === ' ' || k === 'enter')) {
        if (target.closest('.quiz-tools button, .skip-btn')) return
        e.preventDefault()
        if (k === ' ') nextFocus()
        else chooseFocused()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, scan, choose, nextFocus, chooseFocused, tapAnswer, steadyTaps, picked])

  useEffect(() => () => stopSpeaking(), [])

  // In scan mode, never leave the highlight on an answer that has just been crossed out.
  useEffect(() => {
    if (scan && !s.settled && s.wrong.includes(focus)) nextFocus()
  }, [scan, s.settled, s.wrong, focus, nextFocus])

  // A spoken answer belongs to the question it was asked for: moving on (or leaving) stops listening.
  const listener = useRef<Listener | null>(null)
  useEffect(
    () => () => {
      listener.current?.stop()
      listener.current = null
      setListening(false)
    },
    [s.pos, s.settled],
  )

  async function voiceAnswer() {
    if (!q || s.settled) return
    stopSpeaking() // or the microphone would hear the question being read out
    setListening(true)
    setHeard('')
    const l = listen(lang)
    listener.current = l
    const text = await l.result
    if (listener.current !== l) return
    listener.current = null
    setListening(false)
    if (!text) return setHeard("I didn't hear anything. Try again, or tap an answer.")
    const idx = parseAnswer(text, q.options)
    if (idx !== null) {
      setHeard(`I heard: “${text}”`)
      choose(idx)
    } else setHeard(`I heard “${text}” but I'm not sure which answer that is. Say A, B, C or D.`)
  }

  if (!all.length) {
    return (
      <section className="quiz" aria-label="Quiz">
        <div className="quiz-card visual-blend-card">
          <img src={withBase('/images/mode-tap.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h1>No quiz found</h1>
            <p className="muted">Try another page or lesson.</p>
            <button className="btn btn-primary big" onClick={onNewPage}>
              <I n="camera" /> New page
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (s.finished) {
    const total = s.questions.length
    const again = [...new Set([...s.missed, ...s.skipped])].sort((a, b) => a - b)
    return (
      <section className="quiz" aria-label="Quiz results">
        <div className="quiz-card result visual-blend-card">
          <img src={withBase('/images/mode-tap.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h1>Done</h1>
            <p className="stars" aria-label={`${s.firstTry.length} of ${total} right the first time`}>
              {s.questions.map((_, i) => (
                <span key={i} className={s.firstTry.length > i ? 'star on' : 'star'} aria-hidden="true">
                  ★
                </span>
              ))}
            </p>
            <p className="result-text">
              {s.firstTry.length} / {total} first try
              {s.skipped.length > 0 && ` · ${s.skipped.length} skipped`}
            </p>
            <div className="big-actions">
              {again.length > 0 && (
                <button className="btn btn-primary big" onClick={() => dispatch({ type: 'restart', questions: again.map((i) => s.questions[i]) })}>
                  Retry missed ({again.length})
                </button>
              )}
              <button className="btn big" onClick={() => dispatch({ type: 'restart', questions: all })}>
                Play again
              </button>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const revealed = s.settled === 'revealed'
  const lastWrong = s.wrong.length > 0 && !s.settled

  return (
    <section
      className="quiz"
      aria-label="Quiz"
      onClick={(e) => {
        // In scan mode, a tap anywhere that is not a button steps to the next answer.
        if (scan && !(e.target as HTMLElement).closest('button')) nextFocus()
      }}
    >
      <div className="quiz-top">
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={s.questions.length} aria-valuenow={s.pos + 1} aria-label="Question progress">
          {s.questions.map((_, i) => (
            <span key={i} className={i < s.pos ? 'dot done' : i === s.pos ? 'dot now' : 'dot'} />
          ))}
        </div>
        <h1 className="question">{q.question}</h1>
        <div className="quiz-tools">
          <button className="btn" onClick={() => void speak(q.question + '. ' + q.options.map((o, i) => `${LETTERS[i]}. ${o}`).join('. '), { lang })}>
            <I n="speaker" /> Listen
          </button>
          {sttSupported && voiceInput && (
            <button className="btn btn-accent" onClick={voiceAnswer} disabled={!!s.settled || listening}>
              <I n="mic" /> {listening ? 'Listening…' : 'Speak'}
            </button>
          )}
          <button
            className="btn"
            aria-pressed={scan}
            onClick={(e) => {
              e.currentTarget.blur()
              setScan((v) => !v)
            }}
          >
            Scan
          </button>
          <button className="btn" aria-pressed={signing} onClick={() => setSigning((v) => !v)}>
            <I n="hand" /> Sign
          </button>
        </div>
        {signing && (
          <Suspense fallback={<p className="muted">Loading sign recognition…</p>}>
            <SignCamera
              restrictTo={LETTERS.slice(0, q.options.length)}
              onCommit={(l) => choose(LETTERS.indexOf(l))}
              hint="Sign the letter A, B, C or D in ASL and hold it steady."
            />
          </Suspense>
        )}
        {heard && (
          <p className="heard" role="status">
            {heard}
          </p>
        )}
      </div>

      <div className="answers" role="group" aria-label="Answers">
        {q.options.map((o, i) => {
          const isWrong = s.wrong.includes(i)
          const isRight = s.settled && i === q.correctIndex
          const isPicked = steadyTaps && picked === i && !s.settled
          const cls = ['answer', isWrong ? 'wrong' : '', isRight ? 'right' : '', scan && focus === i && !s.settled ? 'scan-focus' : '', isPicked ? 'picked' : ''].join(' ')
          return (
            <button
              key={i}
              className={cls}
              disabled={isWrong || !!s.settled}
              onClick={() => tapAnswer(i)}
              aria-pressed={steadyTaps && !s.settled ? isPicked : undefined}
              aria-label={`${LETTERS[i]}. ${o}${isWrong ? '. Not this one' : ''}${isRight ? '. Correct answer' : ''}${isPicked ? '. Picked, press Check to answer' : ''}`}
            >
              <span className="letter" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span className="answer-text">{o}</span>
            </button>
          )
        })}
      </div>

      <div className="feedback" role="status" aria-live="polite">
        {lastWrong && (
          <p className="gentle">
            Not quite, and that&apos;s okay!{' '}
            {showHints && (
              <>
                <strong>Hint:</strong> {q.hint || 'Look at the page again.'}{' '}
              </>
            )}
            Try another answer.
          </p>
        )}
        {s.settled === 'correct' && (
          <p className="good">
            <I n="check" size={20} /> {s.wrong.length === 0 ? 'Yes!' : 'You got it!'} {q.explanation}
          </p>
        )}
        {revealed && (
          <p className="gentle">
            The answer is{' '}
            <strong>
              {LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
            </strong>
            . {q.explanation}
          </p>
        )}
      </div>

      {steadyTaps && !s.settled && !scan && (
        <div className="check-row-quiz">
          <button className="btn btn-primary big" disabled={picked === null} onClick={() => picked !== null && choose(picked)}>
            {picked === null ? 'Pick an answer, then check it' : `Check answer ${LETTERS[picked]}`}
          </button>
        </div>
      )}

      {!s.settled && (
        <button className="btn btn-ghost skip-btn" onClick={() => dispatch({ type: 'skip' })}>
          Skip for now
        </button>
      )}

      {(s.settled || scan) && (
        <div className="quiz-bottom">
          {s.settled ? (
            <button className="btn btn-primary big" onClick={() => dispatch({ type: 'next' })} autoFocus>
              {s.pos + 1 >= s.questions.length ? 'Finish' : 'Next question'} <I n="arrow" />
            </button>
          ) : (
            <button className="btn btn-primary big" onClick={chooseFocused}>
              Choose {LETTERS[focus]}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
