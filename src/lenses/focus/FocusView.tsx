import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SavedPage } from '../../core/cache'
import { askOffline, askPage } from '../../core/client'
import { chunkEasyRead, chunkPage, estimateMinutes, nextPreview, splitSentences } from '../../core/chunker'
import { overwhelmContext } from '../../ui/overwhelm'
import { isDialogOpen } from '../../shared/dialog'
import { usePrefs, type Tint } from '../../shared/prefs'
import { speak, stopSpeaking, ttsSupported } from '../../shared/speech'
import { haptic } from '../../shared/haptics'
import { ConceptMap } from '../read/ConceptMap'
import { buildTerms, highlightTerms, type TermLike } from '../read/highlight'
import { ReadAlong } from './ReadAlong'
import { loadDone, saveDone } from './progress'
import { isPartlyDone, pickBreakIdea, progressFeedback, resumeIndex, sprintView } from './support'
import { CheckIn } from './CheckIn'
import { alreadyCheckedIn, rememberCheckedIn, type NextId, type TweakId } from '../../shared/feelings'
import { ParkInput, ParkedList } from '../../ui/ParkThought'
import { I } from '../../ui/Icons'
import { withBase } from '../../site/base'

const TINTS: { id: Tint; label: string }[] = [
  { id: 'none', label: 'Plain' },
  { id: 'cream', label: 'Cream' },
  { id: 'blue', label: 'Blue' },
  { id: 'green', label: 'Green' },
  { id: 'rose', label: 'Rose' },
]

type Phase = 'feel' | 'starter' | 'working' | 'checkin' | 'rest'
type HelpKind = 'again' | 'main' | 'interest'

export function FocusView({ page, onNewPage, onQuiz }: { page: SavedPage; onNewPage: () => void; onQuiz: () => void }) {
  const model = page.model
  const {
    textScale, easyRead, dyslexiaFont, ruler, tint, speechRate, lang, stepSize, readAlong, termPills, sprintMinutes, showNext,
    sprintDisplay, taskStarter, literalHelp, interest, checkIn, parkThoughts, steadyTaps,
  } = usePrefs()
  const setPrefs = usePrefs((s) => s.set)

  const chunks = useMemo(() => (easyRead ? chunkEasyRead(model) : chunkPage(model, { sentencesPerStep: stepSize })), [model, easyRead, stepSize])
  const [done, setDone] = useState<Set<string>>(() => new Set(loadDone(page.id, easyRead, stepSize)))
  const [idx, setIdx] = useState(() => resumeIndex(chunks, done))
  const [phase, setPhase] = useState<Phase>(() => (checkIn && !alreadyCheckedIn() ? 'feel' : taskStarter ? 'starter' : 'working'))
  const [goal, setGoal] = useState<number | null>(null) // step number at which to offer a no-pressure check-in
  const [welcome, setWelcome] = useState(() => isPartlyDone(chunks, done))
  const [feedback, setFeedback] = useState('')
  const [charIdx, setCharIdx] = useState(-1)
  const [speaking, setSpeaking] = useState(false)
  const [help, setHelp] = useState<{ label: string; text: string; busy: boolean } | null>(null)
  const [openTerm, setOpenTerm] = useState<TermLike | null>(null)
  const [showSteps, setShowSteps] = useState(false)
  const [sprintEnd, setSprintEnd] = useState<number | null>(null)
  const [sprintTotal, setSprintTotal] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [breakIdea, setBreakIdea] = useState<string | null>(null)
  const [rulerY, setRulerY] = useState<number | null>(null)
  const [parkOpen, setParkOpen] = useState(false)
  const lastAdvance = useRef(0) // "Steady taps": ignore an accidental second press of "Done, next"
  const cardRef = useRef<HTMLDivElement>(null)
  const helpToken = useRef(0) // lets us ignore AI replies that arrive after the student has moved on

  const startSprint = useCallback((minutes: number) => {
    setBreakIdea(null)
    if (!minutes) return setSprintEnd(null)
    setSprintTotal(minutes * 60)
    setSprintEnd(Date.now() + minutes * 60_000)
  }, [])

  // When a page opens, start an automatic sprint if configured.
  useEffect(() => {
    if (sprintMinutes > 0) startSprint(sprintMinutes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id])

  // New step (or mode): stop reading, clear helpers.
  useEffect(() => {
    helpToken.current++
    stopSpeaking()
    setSpeaking(false)
    setCharIdx(-1)
    setHelp(null)
    setOpenTerm(null)
  }, [idx, easyRead])
  useEffect(() => {
    setDone(new Set(loadDone(page.id, easyRead, stepSize)))
  }, [page.id, easyRead, stepSize])
  // When the steps are re-cut (Easy Read, sentences per step, "Make everything simpler" or putting it back),
  // keep the student roughly where they were instead of sending them back to step 1.
  const lastLen = useRef(chunks.length)
  useEffect(() => {
    const old = lastLen.current
    lastLen.current = chunks.length
    if (old === chunks.length) return
    setIdx((i) => (i >= old ? chunks.length : Math.min(chunks.length - 1, Math.floor((i / Math.max(1, old)) * chunks.length))))
  }, [chunks.length])
  useEffect(() => () => stopSpeaking(), [])

  const chunk = chunks[idx]
  const finished = idx >= chunks.length
  const working = phase === 'working'

  // Tell the "Too much?" sheet what the one important thing on screen is, and how to skip it.
  useEffect(() => {
    if (finished || !chunk || !working) {
      overwhelmContext.set(null)
      return
    }
    overwhelmContext.set({
      text: splitSentences(chunk.text.replace(/\n/g, ' '))[0] || chunk.text,
      skip: () => setIdx((i) => Math.min(chunks.length, i + 1)),
    })
    return () => overwhelmContext.set(null)
  }, [chunk, finished, working, chunks.length])

  const persist = useCallback(
    (next: Set<string>) => {
      setDone(next)
      saveDone(page.id, easyRead, [...next], stepSize)
    },
    [page.id, easyRead, stepSize],
  )

  const markDoneAndNext = useCallback(() => {
    if (!chunk) return
    // A tic, a tremor or a quick double press should not skip a step the student has not read.
    const now = Date.now()
    if (steadyTaps && now - lastAdvance.current < 800) return
    lastAdvance.current = now
    haptic.success()
    persist(new Set(done).add(chunk.id))
    const next = idx + 1
    setFeedback(progressFeedback(next, chunks.length))
    setIdx(next)
    if (goal !== null && next >= goal && next < chunks.length) {
      setGoal(null)
      setPhase('checkin')
    }
  }, [chunk, chunks.length, done, goal, idx, persist, steadyTaps])

  const back = useCallback(() => setIdx((i) => Math.max(0, i - 1)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      if (!working || isDialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowLeft') back()
      else if (e.key === 'ArrowRight' && !finished) setIdx((i) => Math.min(chunks.length, i + 1))
      else if (e.key === 'Enter' && !finished && (e.target as HTMLElement).tagName !== 'BUTTON') markDoneAndNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back, chunks.length, finished, markDoneAndNext, working])

  // ---- optional focus sprint (never locks anything; just a gentle nudge to rest) ----
  useEffect(() => {
    if (!sprintEnd) return
    const tick = () => {
      const left = Math.max(0, Math.round((sprintEnd - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        setSprintEnd(null)
        setBreakIdea(pickBreakIdea(Date.now() / 1000))
        haptic.gentle()
      }
    }
    tick()
    const t = window.setInterval(tick, 1000)
    return () => window.clearInterval(t)
  }, [sprintEnd])

  async function readAloud() {
    if (!chunk || speaking) {
      stopSpeaking()
      setSpeaking(false)
      setCharIdx(-1)
      return
    }
    setSpeaking(true)
    await speak(chunk.spoken, { rate: speechRate, lang, onBoundary: readAlong ? setCharIdx : undefined })
    setSpeaking(false)
    setCharIdx(-1)
  }

  async function getHelp(kind: HelpKind) {
    if (!chunk) return
    const text = chunk.text.replace(/\n/g, ' ')
    const label = kind === 'again' ? 'Another way' : kind === 'main' ? 'Main point' : `With ${interest.trim()}`
    const mine = ++helpToken.current
    setHelp({ label, text: '', busy: true })
    const prompt =
      kind === 'again'
        ? `Explain this part again in simpler words, in two short sentences. Only use ideas from the page. Do not mention paragraphs or where it came from: "${text}"`
        : kind === 'main'
          ? `In one very short sentence, what is the main point of this part? Do not mention paragraphs or where it came from: "${text}"`
          : `Explain this part using one short, accurate comparison to "${interest.trim()}". Start with "It is like". Make it clear that this is a comparison. Two short sentences, plain and literal, no jokes. Only use ideas from the page. Do not mention paragraphs: "${text}"`
    let reply: string
    try {
      reply = await askPage(model, prompt)
    } catch {
      reply =
        kind === 'interest'
          ? 'I need an internet connection to make a comparison. The other buttons still work.'
          : kind === 'main'
            ? splitSentences(text)[0] || text
            : model.plainLanguage || askOffline(model, text)
    }
    if (mine === helpToken.current) setHelp({ label, text: reply, busy: false })
  }

  // Key words, plus (if the student wants it) idioms and metaphors with their plain meanings.
  const allTerms: TermLike[] = useMemo(() => buildTerms(model.keyTerms, model.figurative, literalHelp), [model.keyTerms, model.figurative, literalHelp])
  const termsHere = useMemo(() => (chunk ? model.keyTerms.filter((k) => chunk.text.toLowerCase().includes(k.term.toLowerCase())) : []), [chunk, model.keyTerms])
  const figHere = useMemo(() => (chunk && literalHelp ? allTerms.filter((t) => t.figurative && chunk.text.toLowerCase().includes(t.term.toLowerCase())) : []), [chunk, literalHelp, allTerms])

  const renderText = (text: string) =>
    highlightTerms(text, allTerms).map((s, i) =>
      s.term ? (
        <button
          key={i}
          className={`term${s.term.figurative ? ' fig' : ''}`}
          onClick={() => setOpenTerm(s.term!)}
          aria-label={`${s.text}: ${s.term.figurative ? 'not literal' : 'key word'}. Show meaning.`}
        >
          {s.text}
        </button>
      ) : (
        <span key={i}>{s.text}</span>
      ),
    )

  const moveRuler = (e: React.PointerEvent) => {
    if (!ruler || !cardRef.current) return
    const r = cardRef.current.getBoundingClientRect()
    setRulerY(e.clientY - r.top)
  }

  const progressPct = chunks.length ? Math.round((Math.min(idx, chunks.length) / chunks.length) * 100) : 0
  const sprint = sprintEnd ? sprintView(remaining, sprintTotal, sprintDisplay) : null
  // ---- "How are you right now?" ----
  const moveIdea = useMemo(() => pickBreakIdea(page.savedAt / 1000), [page.savedAt])
  const afterCheckIn = useCallback(
    (next: NextId | 'usual') => {
      rememberCheckedIn()
      if (next === 'rest') return setPhase('rest')
      if (next === 'one-step') {
        setGoal(idx + 1)
        setWelcome(false)
        return setPhase('working')
      }
      // "Ready" or "Skip": carry on exactly as the student's settings say.
      setPhase(next === 'usual' && taskStarter ? 'starter' : 'working')
    },
    [idx, taskStarter],
  )
  const applyTweak = (id: Exclude<TweakId, 'park'>) => {
    if (id === 'smaller-steps') setPrefs(stepSize > 1 ? { stepSize: 1 } : { easyRead: true })
    else if (id === 'calm') setPrefs({ calm: true, sounds: false })
    else if (id === 'sprint') startSprint(5)
  }

  const startWith = (how: 'one' | 'two' | 'all') => {
    if (how === 'one') setGoal(idx + 1)
    if (how === 'two') startSprint(2)
    setWelcome(false)
    setPhase('working')
  }

  if (!chunks.length) {
    return (
      <section className="focus" aria-label="Focus mode">
        <div className="focus-card">
          <p>I couldn&apos;t find any text on this page. Try another photo.</p>
          <button className="btn btn-primary big" onClick={onNewPage}>
            <I n="camera" /> New page
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className={`focus${dyslexiaFont ? ' dyslexia' : ''}`} aria-label="Focus mode">
      <h1 className="sr-only">{model.title}</h1>
      {working && !finished && (
        <details className="focus-tools">
          <summary>
            <I n="sliders" /> Tools
          </summary>
          <div className="tool-row">
            <button className="btn" onClick={() => setPrefs({ textScale: Math.max(0.85, +(textScale - 0.15).toFixed(2)) })} aria-label="Smaller text">
              A−
            </button>
            <button className="btn" onClick={() => setPrefs({ textScale: Math.min(1.75, +(textScale + 0.15).toFixed(2)) })} aria-label="Bigger text">
              A+
            </button>
            <button className="btn" aria-pressed={ruler} onClick={() => setPrefs({ ruler: !ruler })}>
              <I n="ruler" /> Ruler
            </button>
            <button className="btn" aria-pressed={easyRead} onClick={() => setPrefs({ easyRead: !easyRead })}>
              Easy
            </button>
            <button className="btn" onClick={() => setPhase('feel')}>
              <I n="heart" /> Mood
            </button>
            <label className="btn btn-ghost select-btn">
              <I n="palette" />
              <select value={tint} onChange={(e) => setPrefs({ tint: e.target.value as Tint })} aria-label="Background colour">
                {TINTS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="btn btn-ghost select-btn">
              <I n="clock" />
              <select value="" onChange={(e) => startSprint(Number(e.target.value))} aria-label="Start a focus sprint">
                <option value="">Sprint…</option>
                <option value="5">5 min</option>
                <option value="10">10 min</option>
                <option value="15">15 min</option>
                <option value="0">Off</option>
              </select>
            </label>
          </div>
        </details>
      )}

      {(working || finished) && (
        <div className="focus-top">
          <div
            className="focus-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={chunks.length}
            aria-valuenow={Math.min(idx, chunks.length)}
            aria-label="Progress through the page"
          >
            <span style={{ width: `${progressPct}%` }} />
          </div>
          <button className="btn btn-ghost" onClick={() => setShowSteps((v) => !v)} aria-expanded={showSteps}>
            <I n="steps" /> Steps {done.size}/{chunks.length}
          </button>
          {sprint && (
            <button className="btn btn-ghost sprint-btn" onClick={() => setSprintEnd(null)} aria-label={sprint.spoken}>
              <I n="clock" /> {sprint.label}
              {sprint.fraction !== null && (
                <span className="sprint-bar" aria-hidden="true">
                  <i style={{ width: `${Math.round(sprint.fraction * 100)}%` }} />
                </span>
              )}
            </button>
          )}
        </div>
      )}

      {/* Neutral, immediate feedback: facts only. No points, streaks or praise-for-compliance. */}
      {feedback && working && (
        <p className="feedback-line" role="status" aria-live="polite">
          {feedback}
        </p>
      )}

      {breakIdea && (
        <div className="break-note" role="status">
          <p>Break idea: {breakIdea}</p>
          <button className="btn btn-primary" onClick={() => setBreakIdea(null)}>
            Continue
          </button>
        </div>
      )}

      {showSteps && (
        <ol className="steps-list" aria-label="All steps">
          {chunks.map((c, i) => (
            <li key={c.id}>
              <button
                className={`step${i === idx ? ' now' : ''}`}
                onClick={() => {
                  setIdx(i)
                  setShowSteps(false)
                  if (phase !== 'working') setPhase('working')
                }}
              >
                <span className="tick" aria-hidden="true">
                  <i className={done.has(c.id) ? 'tk done' : i === idx ? 'tk now' : 'tk'} />
                </span>
                <span>{(c.kind === 'figure' ? 'Diagram: ' : '') + (c.text.replace(/\n/g, ' ').slice(0, 60) || 'Picture')}</span>
                <span className="sr-only">{done.has(c.id) ? 'Done' : 'Not done yet'}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {phase === 'feel' ? (
        <CheckIn
          ctx={{ steps: Math.max(1, chunks.length - idx), minutes: estimateMinutes(chunks.slice(idx)), hasQuiz: model.quiz.length > 0, moveIdea }}
          parkAvailable={parkThoughts}
          onTweak={applyTweak}
          onNext={afterCheckIn}
        />
      ) : phase === 'rest' ? (
        <div className="focus-card starter visual-blend-card">
          <img src={withBase('/images/calm-breathe.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h2>Saved</h2>
            <p className="muted">Step {idx + 1} of {chunks.length}</p>
            <div className="choices-col">
              <button className="btn btn-primary big" onClick={() => setPhase('working')}>
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : finished ? (
        <div className="focus-card finish visual-blend-card">
          <img src={withBase('/images/mode-focus.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h1>Done</h1>
            <p className="muted">
              {done.size} / {chunks.length} steps
            </p>
            <ParkedList />
            <div className="big-actions">
              {model.quiz.length > 0 && (
                <button className="btn btn-primary big" onClick={onQuiz}>
                  Try quiz ({model.quiz.length})
                </button>
              )}
              <button
                className="btn big"
                onClick={() => {
                  setIdx(0)
                  setPhase('working')
                }}
              >
                Start again
              </button>
            </div>
          </div>
        </div>
      ) : phase === 'starter' ? (
        <div className="focus-card starter visual-blend-card">
          <img src={withBase('/images/mode-focus.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h2>{welcome ? `Resume step ${idx + 1}?` : 'Pick a pace'}</h2>
            <p className="muted">
              {chunks.length} steps · ~{estimateMinutes(chunks.slice(idx))} min
            </p>
            <div className="choices-col">
              <button className="btn btn-primary big" onClick={() => startWith('one')}>
                1 step
              </button>
              <button className="btn big" onClick={() => startWith('two')}>
                2 minutes
              </button>
              <button className="btn big" onClick={() => startWith('all')}>
                All steps
              </button>
            </div>
            {welcome && (
              <button
                className="linkish"
                onClick={() => {
                  setIdx(0)
                  setWelcome(false)
                }}
              >
                Restart
              </button>
            )}
          </div>
        </div>
      ) : phase === 'checkin' ? (
        <div className="focus-card starter visual-blend-card">
          <img src={withBase('/images/calm-breathe.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
          <div className="blend-panel-scrim" aria-hidden="true" />
          <div className="blend-copy">
            <h2>Step done</h2>
            <p className="muted">Place saved.</p>
            <div className="choices-col">
              <button
                className="btn btn-primary big"
                onClick={() => {
                  setGoal(idx + 1)
                  setPhase('working')
                }}
              >
                1 more step
              </button>
              <button className="btn big" onClick={() => setPhase('working')}>
                Keep going
              </button>
              <button className="btn big" onClick={() => setPhase('rest')}>
                Stop for now
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <p className="step-count">
            Step {idx + 1} / {chunks.length}
            {showNext && <span> · ~{estimateMinutes(chunks.slice(idx))} min</span>}
            {welcome && (
              <>
                {' '}
                ·{' '}
                <button
                  className="linkish"
                  onClick={() => {
                    setIdx(0)
                    setWelcome(false)
                  }}
                >
                  Restart
                </button>
              </>
            )}
          </p>
          <div ref={cardRef} className={`focus-card${ruler ? ' with-ruler' : ''}`} onPointerMove={moveRuler} onPointerDown={moveRuler}>
            {chunk.title && chunk.kind !== 'heading' && <p className="focus-title">{chunk.title}</p>}
            {chunk.kind === 'figure' ? (
              <>
                {(model.figures.find((f) => f.id === chunk.figureId) ?? model.figures[0]) && (
                  <ConceptMap figure={(model.figures.find((f) => f.id === chunk.figureId) ?? model.figures[0])!} />
                )}
                {chunk.text && <p className="focus-text">{renderText(chunk.text)}</p>}
              </>
            ) : chunk.kind === 'list' ? (
              <ul className="focus-text focus-list">
                {chunk.text.split('\n').map((li, i) => (
                  <li key={i}>{renderText(li)}</li>
                ))}
              </ul>
            ) : chunk.kind === 'equation' ? (
              <p className="equation focus-text">{chunk.text}</p>
            ) : (
              <p className="focus-text">{readAlong && speaking && charIdx >= 0 ? <ReadAlong text={chunk.text} charIndex={charIdx} /> : renderText(chunk.text)}</p>
            )}
            {ruler && rulerY !== null && <div className="ruler" style={{ top: Math.max(0, rulerY - 26) }} aria-hidden="true" />}
          </div>

          {showNext && (
            <p className="next-up" role="note">
              {nextPreview(chunks, idx, model.quiz.length > 0)}
            </p>
          )}

          {figHere.length > 0 && (
            <div className="term-pills" role="group" aria-label="Phrases in this step that are not literal">
              {figHere.map((t) => (
                <button key={t.term} className="pill fig-pill" aria-pressed={openTerm?.term === t.term} onClick={() => setOpenTerm(openTerm?.term === t.term ? null : t)}>
                  Not literal: &ldquo;{t.term}&rdquo;
                </button>
              ))}
            </div>
          )}
          {termPills && termsHere.length > 0 && (
            <div className="term-pills" role="group" aria-label="Key words in this step">
              {termsHere.map((k) => (
                <button key={k.term} className="pill" aria-pressed={openTerm?.term === k.term} onClick={() => setOpenTerm(openTerm?.term === k.term ? null : k)}>
                  <span aria-hidden="true">{k.emoji || '💡'}</span> {k.term}
                </button>
              ))}
            </div>
          )}
          {openTerm && (
            <p className="callout" role="status">
              <strong>{openTerm.figurative ? `Not literal, “${openTerm.term}”:` : `${openTerm.emoji ?? ''} ${openTerm.term}:`}</strong> {openTerm.definition}
            </p>
          )}

          <div className="helpers">
            {ttsSupported && (
              <button className="btn" onClick={readAloud}>
                {speaking ? (
                  <>
                    <I n="stop" /> Stop
                  </>
                ) : (
                  <>
                    <I n="speaker" /> Read to me
                  </>
                )}
              </button>
            )}
            <button className="btn" onClick={() => getHelp('again')} disabled={chunk.kind === 'figure'}>
              <I n="refresh" /> Another way
            </button>
            <button className="btn" onClick={() => getHelp('main')} disabled={chunk.kind === 'figure'}>
              <I n="target" /> Main point
            </button>
            {interest.trim() && (
              <button className="btn" onClick={() => getHelp('interest')} disabled={chunk.kind === 'figure'}>
                <I n="sparkle" /> With {interest.trim()}
              </button>
            )}
            {parkThoughts && (
              <button className="btn" aria-expanded={parkOpen} onClick={() => setParkOpen((v) => !v)}>
                <I n="pin" /> Park a thought
              </button>
            )}
          </div>
          {parkThoughts && parkOpen && <ParkInput onClose={() => setParkOpen(false)} />}
          {help && (
            <p className="callout" role="status">
              <strong>{help.label}:</strong> {help.busy ? 'Thinking…' : help.text}
            </p>
          )}

          <div className="focus-nav">
            <button className="btn big" onClick={back} disabled={idx === 0}>
              <I n="back" /> Back
            </button>
            <button className="btn btn-primary big" onClick={markDoneAndNext}>
              Done, next <I n="arrow" />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
