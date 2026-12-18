import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lens } from '../shared/prefs'
import { usePrefs } from '../shared/prefs'
import { openCamera, stopCamera } from './camera'
import { analyzeFrame, sampleVideo, SteadyDetector, MESSAGES, type FrameReport, type Guidance } from './framingCoach'
import { processPhoto, demoPage } from '../core/pipeline'
import { listPages, type SavedPage } from '../core/cache'
import { chime, guidanceTone } from '../shared/earcons'
import { haptic } from '../shared/haptics'
import { speak, stopSpeaking } from '../shared/speech'
import { Processing } from '../ui/Processing'
import { LessonLibrary } from '../lessons/LessonLibrary'
import { AI_AVAILABLE } from '../site/config'
import { LESSON_COUNT } from '../lessons/meta'
import { withBase } from '../site/base'

const TICK_MS = 200

const HEADINGS: Record<Lens, string> = {
  listen: 'Point at your page',
  read: 'Open a page',
  tap: 'Open a page',
  focus: 'Open a page',
}

export function CaptureView({
  lens,
  onPage,
}: {
  lens: Lens
  onPage: (p: SavedPage) => void
}) {
  const lang = usePrefs((s) => s.lang)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const busyRef = useRef(false)
  const runToken = useRef(0)
  const [camError, setCamError] = useState('')
  const [report, setReport] = useState<FrameReport | null>(null)
  const [steady, setSteady] = useState(0)
  const [status, setStatus] = useState<'aiming' | 'reading' | 'error'>('aiming')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<SavedPage[]>([])
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState<'scan' | 'lessons'>(() => {
    try {
      return sessionStorage.getItem('anypage:open-lessons') === '1' || !AI_AVAILABLE ? 'lessons' : 'scan'
    } catch {
      return 'scan'
    }
  })
  const isListen = lens === 'listen'

  useEffect(() => {
    const refresh = () => void listPages().then(setSaved)
    refresh()
    window.addEventListener('anypage:pages-changed', refresh)
    try {
      sessionStorage.removeItem('anypage:open-lessons')
    } catch {
      /* storage unavailable */
    }
    return () => window.removeEventListener('anypage:pages-changed', refresh)
  }, [])

  const run = useCallback(
    async (src: Blob | HTMLCanvasElement | HTMLVideoElement) => {
      if (busyRef.current) return
      busyRef.current = true
      const mine = ++runToken.current
      setStatus('reading')
      stopCamera(streamRef.current)
      stopSpeaking()
      if (isListen) void speak('Got it. Reading the page. One moment.', { lang })
      try {
        const page = await processPhoto(src, lang)
        if (mine !== runToken.current) return
        onPage(page)
      } catch (e) {
        if (mine !== runToken.current) return
        const msg = e instanceof Error ? e.message : 'Something went wrong.'
        setError(msg)
        setStatus('error')
        haptic.alert()
        if (isListen) {
          chime.error()
          void speak(`Sorry. ${msg} Tap anywhere on the screen to try again.`, { lang })
        }
      } finally {
        if (mine === runToken.current) busyRef.current = false
      }
    },
    [isListen, lang, onPage],
  )

  // Leaving this screen while a photo is being read: ignore the answer when it arrives.
  useEffect(() => () => void runToken.current++, [])

  // Camera + framing coach loop (only active on the Scan tab).
  useEffect(() => {
    if (tab !== 'scan') return
    let cancelled = false
    let timer = 0
    const steadyDetector = new SteadyDetector()
    let lastSpoken: Guidance | null = null
    let lastSpokenAt = 0
    let speaking = false
    let tick = 0

    async function start() {
      try {
        const stream = await openCamera()
        if (cancelled || busyRef.current) return stopCamera(stream)
        streamRef.current = stream
        const v = videoRef.current
        if (!v) return stopCamera(stream)
        v.srcObject = stream
        await v.play().catch(() => undefined)
        if (cancelled) return
        setCamError('')
        if (isListen)
          void speak('Point the camera at your page. I will guide you and take the photo by myself.', { lang }).then(() => (lastSpokenAt = Date.now()))
      } catch {
        if (cancelled) return
        setCamError('Camera unavailable')
        if (isListen) void speak('The camera is not available. Tap the screen, then choose a photo or the demo page.', { lang })
        return
      }
      timer = window.setInterval(() => {
        const v = videoRef.current
        if (!v || busyRef.current) return
        const frame = sampleVideo(v)
        if (!frame) return
        const r = analyzeFrame(frame)
        const isSteady = steadyDetector.push(frame, r)
        setReport(r)
        setSteady(steadyDetector.progress)
        tick++

        if (isListen) {
          const now = Date.now()
          const needsWords = r.guidance !== 'good' && (r.guidance !== lastSpoken || now - lastSpokenAt > 4000)
          if (!speaking && needsWords) {
            speaking = true
            lastSpoken = r.guidance
            lastSpokenAt = now
            void speak(MESSAGES[r.guidance], { lang }).finally(() => (speaking = false))
          } else if (!speaking && tick % 3 === 0) {
            guidanceTone(r.score)
          }
          if (r.guidance === 'good' && lastSpoken !== 'good' && !speaking) {
            lastSpoken = 'good'
            chime.ready()
          }
        } else if (r.guidance === 'good' && steadyDetector.progress >= 1) {
          haptic.tap()
        }

        if (isSteady && isListen) {
          window.clearInterval(timer)
          chime.capture()
          haptic.capture()
          const shot = document.createElement('canvas')
          shot.width = v.videoWidth
          shot.height = v.videoHeight
          shot.getContext('2d')!.drawImage(v, 0, 0)
          void run(shot)
        }
      }, TICK_MS)
    }
    void start()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      stopCamera(streamRef.current)
      stopSpeaking()
    }
  }, [isListen, lang, run, attempt, tab])

  const shutter = () => {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    haptic.capture()
    const shot = document.createElement('canvas')
    shot.width = v.videoWidth
    shot.height = v.videoHeight
    shot.getContext('2d')!.drawImage(v, 0, 0)
    void run(shot)
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) void run(f)
    e.target.value = ''
  }

  const cancel = () => {
    runToken.current++
    busyRef.current = false
    setStatus('aiming')
    setError('')
    setAttempt((n) => n + 1)
  }

  const retry = () => {
    setStatus('aiming')
    setError('')
    setAttempt((n) => n + 1)
  }

  const guidance = report?.guidance
  const noCamera = !!camError

  return (
    <section className="capture" aria-label="Open a study page" onClick={tab === 'scan' && status === 'error' && isListen ? retry : undefined}>
      <header className="capture-top">
        <h1>{tab === 'lessons' ? 'Lessons' : HEADINGS[lens]}</h1>
        <div className="capture-tabs" role="tablist" aria-label="Page source">
          <button role="tab" aria-selected={tab === 'scan'} className="tab-pill" onClick={() => setTab('scan')}>
            Scan / Photo
          </button>
          <button role="tab" aria-selected={tab === 'lessons'} className="tab-pill" onClick={() => setTab('lessons')}>
            {LESSON_COUNT} Lessons
          </button>
        </div>
      </header>

      {tab === 'lessons' ? (
        <LessonLibrary onOpen={onPage} />
      ) : (
        <>
          {!AI_AVAILABLE && (
            <p className="capture-note" role="note">
              Reading new photos is not switched on for this site. Open the sample page to see how a scanned page works.
            </p>
          )}

          {status === 'reading' && <Processing onCancel={cancel} />}

          {status === 'error' && (
            <div className="error-card" role="alert">
              <p className="error-title">Could not read page</p>
              <p>{error}</p>
              <button
                className="btn btn-primary"
                onClick={(e) => {
                  e.stopPropagation()
                  retry()
                }}
              >
                Try again
              </button>
            </div>
          )}

          {status === 'aiming' && !noCamera && (
            <div className={`viewfinder guide-${guidance ?? 'none'}`}>
              <video ref={videoRef} playsInline muted aria-hidden="true" />
              <div className="corners" aria-hidden="true" style={{ ['--steady' as string]: steady }}>
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="coach" role="status" aria-live={isListen ? 'off' : 'polite'}>
                {guidance ? MESSAGES[guidance] : 'Starting camera…'}
              </div>
              <button className="shutter" onClick={shutter} aria-label="Take photo">
                <span />
              </button>
            </div>
          )}

          {(status !== 'aiming' || noCamera) && <video ref={videoRef} playsInline muted hidden aria-hidden="true" />}

          {status !== 'reading' && (
            <div className="capture-actions two">
              <label className="action-card visual-blend">
                <img src={withBase('/images/capture-scan.jpg')} alt="" className="blend-bg" width={760} height={570} />
                <span className="blend-scrim" aria-hidden="true" />
                <span className="action-text">
                  <strong>Upload photo</strong>
                  <small>Gallery or files</small>
                </span>
                <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
              </label>
              <button className="action-card visual-blend" onClick={() => onPage(demoPage())}>
                <img src={withBase('/images/hero-study.jpg')} alt="" className="blend-bg" width={960} height={720} />
                <span className="blend-scrim" aria-hidden="true" />
                <span className="action-text">
                  <strong>Sample page</strong>
                  <small>Try offline</small>
                </span>
              </button>
            </div>
          )}

          {status === 'aiming' && saved.length > 0 && (
            <div className="saved">
              <h2>Recent</h2>
              <ul>
                {saved.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <button className="saved-item" onClick={() => onPage(p)}>
                      {p.thumb && <img src={p.thumb} alt="" />}
                      <span>{p.model.title || 'Untitled page'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
