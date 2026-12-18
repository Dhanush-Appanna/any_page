import { useCallback, useEffect, useRef, useState } from 'react'
import type { SavedPage } from '../../core/cache'
import { spokenText } from '../../core/pageModel'
import { askOffline, askPage } from '../../core/client'
import { layoutFigure } from '../../core/layout'
import { isDialogOpen } from '../../shared/dialog'
import { usePrefs } from '../../shared/prefs'
import { listen, speak, speechGeneration, stopSpeaking, sttSupported, type Listener } from '../../shared/speech'
import { parseCommand, type Command } from '../../shared/commands'
import { chime, playSequence } from '../../shared/earcons'
import { haptic } from '../../shared/haptics'
import { announce, introText, spellOut, summaryText, termsText } from './narrator'
import { I } from '../../ui/Icons'
import { withBase } from '../../site/base'

type Status = 'idle' | 'reading' | 'paused' | 'listening' | 'thinking'

const HOLD_MS = 450
const SWIPE_PX = 60

export function ListenView({ page, onNewPage }: { page: SavedPage; onNewPage: () => void }) {
  const model = page.model
  const blocks = model.blocks
  const { speechRate, lang, autoRead, voiceInput } = usePrefs()
  const setPrefs = usePrefs((s) => s.set)

  const [idx, setIdx] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const [heard, setHeard] = useState('')
  const [answer, setAnswer] = useState('')
  const [typed, setTyped] = useState('')

  const idxRef = useRef(0)
  const token = useRef(0) // bump to cancel the reading loop
  const rateRef = useRef(speechRate)
  const listener = useRef<Listener | null>(null)
  const holdTimer = useRef(0)
  const talking = useRef(false)
  const lastTap = useRef(0)
  const start = useRef({ x: 0, y: 0 })
  const lastTerm = useRef('')
  rateRef.current = speechRate

  const say = useCallback((text: string) => speak(text, { rate: rateRef.current, lang }), [lang])

  /** Stops listening and forgets what was being said, because the student chose something else (or left). */
  const dropListener = useCallback(() => {
    const l = listener.current
    listener.current = null
    talking.current = false
    l?.stop()
  }, [])

  const readFrom = useCallback(
    async (from: number) => {
      dropListener()
      const mine = ++token.current
      // Speech stopped from outside (Pause, the sign camera): stay where we are, and let the button say Play.
      const interrupted = () => {
        if (token.current === mine) setStatus('paused')
      }
      setStatus('reading')
      for (let i = Math.max(0, from); i < blocks.length; i++) {
        if (token.current !== mine) return
        idxRef.current = i
        setIdx(i)
        const b = blocks[i]
        if (b.type === 'figure') {
          const fig = model.figures.find((f) => f.id === b.figureId) ?? model.figures[0]
          if (fig) {
            playSequence(layoutFigure(fig).map((p) => ({ x: p.x, y: p.y })))
            const before = speechGeneration()
            await new Promise((r) => setTimeout(r, 400 + fig.nodes.length * 320))
            if (token.current !== mine) return
            if (speechGeneration() !== before) return interrupted()
          }
        }
        const finished = await say(announce(b, model, i, blocks.length))
        if (token.current !== mine) return
        if (!finished) return interrupted()
        const before = speechGeneration()
        await new Promise((r) => setTimeout(r, 250))
        if (token.current === mine && speechGeneration() !== before) return interrupted()
      }
      if (token.current === mine) {
        chime.done()
        setStatus('idle')
        await say('That is the end of the page. Hold the screen to ask a question, or say new page to scan another.')
      }
    },
    [blocks, dropListener, model, say],
  )

  const stopReading = useCallback(() => {
    dropListener()
    token.current++
    stopSpeaking()
  }, [dropListener])

  const speakOnce = useCallback(
    async (text: string) => {
      stopReading()
      const mine = token.current
      setStatus('reading')
      await say(text)
      if (token.current === mine) setStatus('idle')
    },
    [say, stopReading],
  )

  const step = useCallback(
    (delta: number) => {
      const next = idxRef.current + delta
      if (next < 0) return void speakOnce('This is the beginning of the page.')
      if (next >= blocks.length) return void speakOnce('That is the end of the page.')
      haptic.tap()
      void readFrom(next)
    },
    [blocks.length, readFrom, speakOnce],
  )

  const ask = useCallback(
    async (question: string) => {
      stopReading()
      const mine = token.current
      setStatus('thinking')
      setAnswer('')
      let reply: string
      try {
        reply = await askPage(model, question)
      } catch {
        reply = askOffline(model, question)
      }
      if (token.current !== mine) return // the student moved on while the AI was thinking
      setAnswer(reply)
      chime.done()
      setStatus('reading')
      await say(reply)
      if (token.current === mine) setStatus('idle')
    },
    [model, say, stopReading],
  )

  const run = useCallback(
    (cmd: Command) => {
      switch (cmd.type) {
        case 'next':
          return step(1)
        case 'prev':
          return step(-1)
        case 'repeat':
          return void readFrom(idxRef.current)
        case 'pause':
          stopReading()
          setStatus('paused')
          return
        case 'resume':
          return void readFrom(idxRef.current)
        case 'slower':
          setPrefs({ speechRate: Math.max(0.6, +(rateRef.current - 0.2).toFixed(1)) })
          rateRef.current = Math.max(0.6, +(rateRef.current - 0.2).toFixed(1))
          return void speakOnce('Okay, slower.')
        case 'faster':
          setPrefs({ speechRate: Math.min(2, +(rateRef.current + 0.2).toFixed(1)) })
          rateRef.current = Math.min(2, +(rateRef.current + 0.2).toFixed(1))
          return void speakOnce('Okay, faster.')
        case 'summary':
          return void speakOnce(summaryText(model))
        case 'terms':
          lastTerm.current = model.keyTerms[0]?.term ?? ''
          return void speakOnce(termsText(model))
        case 'diagram': {
          const fig = model.figures[0]
          return void speakOnce(fig ? fig.spokenDescription || fig.altText : 'There is no diagram on this page.')
        }
        case 'spell': {
          const word = cmd.word || lastTerm.current || model.keyTerms[0]?.term || model.title
          return void speakOnce(word ? `${word} is spelled: ${spellOut(word)}.` : 'I have nothing to spell.')
        }
        case 'newPage':
          stopReading()
          return onNewPage()
        case 'question':
          return void ask(cmd.text)
      }
    },
    [ask, model, onNewPage, readFrom, setPrefs, speakOnce, step, stopReading],
  )

  const finishListening = useCallback(
    async (l: Listener) => {
      const text = await l.result
      if (listener.current !== l) return
      listener.current = null
      talking.current = false
      if (!text) {
        setStatus((s) => (s === 'listening' ? 'idle' : s))
        return void speakOnce("I didn't hear anything. Try again.")
      }
      setHeard(text)
      run(parseCommand(text))
    },
    [run, speakOnce],
  )

  // ---- push to talk / tap to ask ----
  const beginTalking = useCallback(() => {
    if (talking.current) return
    if (!voiceInput) {
      void speakOnce('Voice questions are turned off in Settings. Use the text box at the bottom.')
      return
    }
    if (!sttSupported) {
      void speakOnce('Voice questions are not supported in this browser. Use the text box at the bottom.')
      return
    }
    stopReading()
    talking.current = true
    haptic.gentle()
    chime.listening()
    setStatus('listening')
    setHeard('')
    const l = listen(lang)
    listener.current = l
    void finishListening(l)
  }, [finishListening, lang, speakOnce, stopReading, voiceInput])

  const endTalking = useCallback(() => {
    if (!talking.current || !listener.current) return
    listener.current.stop()
  }, [])

  // ---- gestures on the big surface ----
  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { x: e.clientX, y: e.clientY }
    window.clearTimeout(holdTimer.current)
    holdTimer.current = window.setTimeout(beginTalking, HOLD_MS)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    window.clearTimeout(holdTimer.current)
    if (talking.current) return endTalking()
    const dx = e.clientX - start.current.x
    const dy = e.clientY - start.current.y
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) return step(dx > 0 ? 1 : -1) // same direction as screen readers: right is next
    if (dy > SWIPE_PX * 1.2) return void readFrom(idxRef.current)
    const now = Date.now()
    if (now - lastTap.current < 350) {
      lastTap.current = 0
      if (status === 'reading') {
        stopReading()
        setStatus('paused')
      } else void readFrom(idxRef.current)
    } else lastTap.current = now
  }
  const onPointerCancel = () => {
    window.clearTimeout(holdTimer.current)
    if (talking.current) endTalking()
  }

  // Keyboard equivalents.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isDialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'SELECT') return
      if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowDown' || e.key === 'r') void readFrom(idxRef.current)
      else if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') {
        e.preventDefault()
        if (status === 'reading') run({ type: 'pause' })
        else run({ type: 'resume' })
      } else if (e.key === 'q' && !e.repeat) beginTalking()
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === 'q') endTalking()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [beginTalking, endTalking, readFrom, run, status, step])

  // Start reading on mount.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (!autoRead) {
        setStatus('paused') // Settings: auto-read is off, so wait for Play
        return
      }
      setStatus('reading')
      // Any button, gesture or question during the introduction takes over: do not jump back to the start after it.
      const mine = ++token.current
      const finished = await say(introText(model))
      if (cancelled || token.current !== mine) return
      if (finished) void readFrom(0)
      else setStatus('paused')
    })()
    return () => {
      cancelled = true
      stopReading()
      window.clearTimeout(holdTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const current = blocks[idx]
  const label: Record<Status, string> = {
    idle: 'Ready',
    reading: 'Reading…',
    paused: 'Paused',
    listening: 'Listening…',
    thinking: 'Thinking…',
  }

  return (
    <section className="listen" aria-label="Listen mode">
      <h1 className="sr-only">{model.title}</h1>
      <div
        className={`surface status-${status}`}
        role="group"
        aria-label="Listening surface. Swipe right for next, left for previous, double tap to pause, press and hold to ask a question."
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="pulse" aria-hidden="true" />
        {(status === 'idle' || status === 'paused') && (
          <>
            <img src={withBase('/images/mode-listen.jpg')} alt="" className="blend-bg blend-soft" width={720} height={540} />
            <div className="blend-panel-scrim" aria-hidden="true" />
          </>
        )}
        <div className="surface-top">
          <div className="status-pill" role="status">
            {label[status]}
          </div>
          {blocks.length > 0 && (
            <p className="listen-part">
              {Math.min(idx + 1, blocks.length)} / {blocks.length}
            </p>
          )}
        </div>
        <p className="caption" data-type={current?.type}>
          {current ? spokenText(current, model) || current.text : 'Empty page.'}
        </p>
        {heard && <p className="qa qa-q">You: “{heard}”</p>}
        {answer && <p className="qa qa-a">{answer}</p>}
      </div>

      <div className="listen-controls">
        <button className="btn" onClick={() => step(-1)}>
          <I n="prev" /> Back
        </button>
        <button className="btn btn-primary" onClick={() => (status === 'reading' ? run({ type: 'pause' }) : run({ type: 'resume' }))}>
          {status === 'reading' ? 'Pause' : 'Play'}
        </button>
        <button className="btn" onClick={() => step(1)}>
          Next <I n="next" />
        </button>
        {voiceInput && (
        <button
          className="btn btn-accent"
          aria-pressed={status === 'listening'}
          onClick={() => (status === 'listening' ? endTalking() : beginTalking())}
          aria-label={status === 'listening' ? 'Stop listening' : 'Ask a question by voice'}
        >
          <I n="mic" /> {status === 'listening' ? 'Stop' : 'Ask'}
        </button>
        )}
      </div>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault()
          const q = typed.trim()
          if (!q) return
          setTyped('')
          setHeard(q)
          run(parseCommand(q))
        }}
      >
        <label className="sr-only" htmlFor="typed-q">
          Type a question
        </label>
        <input id="typed-q" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Ask a question…" />
        <button className="btn">Ask</button>
      </form>
    </section>
  )
}
