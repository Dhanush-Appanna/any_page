import { useCallback, useEffect, useState } from 'react'
import { usePrefs, type Lens } from './shared/prefs'
import { stopSpeaking } from './shared/speech'
import { profileById } from './shared/profiles'
import type { SavedPage } from './core/cache'
import { demoPage } from './core/pipeline'
import { Onboarding } from './ui/Onboarding'
import { LensSwitcher } from './ui/LensSwitcher'
import { SettingsPanel } from './ui/SettingsPanel'
import { SignDialog } from './ui/SignDialog'
import { OverwhelmedSheet } from './ui/OverwhelmedSheet'
import { AboutMeDialog } from './ui/AboutMe'
import './wellbeing.css'
import { I, Logo, PlusIcon } from './ui/Icons'
import { CaptureView } from './capture/CaptureView'
import { ListenView } from './lenses/listen/ListenView'
import { ReadView } from './lenses/read/ReadView'
import { QuizView } from './lenses/tap/QuizView'
import { FocusView } from './lenses/focus/FocusView'
import { Link } from './site/router'

/**
 * The app itself (profile picker, capture screen and the four modes). Loaded on demand,
 * so the home page and policy pages do not have to download any of it.
 */
export default function AppView() {
  const prefs = usePrefs()
  const { lens, dim } = prefs
  const setPrefs = prefs.set
  const [page, setPage] = useState<SavedPage | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [signOpen, setSignOpen] = useState(false)
  const [overwhelmedOpen, setOverwhelmedOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  // The website's "Try sign language" button leaves a flag: open the sign tool straight away (choosing a sensible profile if none yet).
  useEffect(() => {
    let flagged = false
    try {
      flagged = sessionStorage.getItem('anypage:open-sign') === '1'
      sessionStorage.removeItem('anypage:open-sign')
    } catch {
      /* storage unavailable */
    }
    if (!flagged) return
    if (!usePrefs.getState().lens) {
      const p = profileById('nonspeaking')
      if (p) usePrefs.getState().applyProfile(p.id, p.lens, p.settings)
    }
    setSignOpen(true)
  }, [])

  // The website's "Browse lessons" button: go straight to the library. A first-time visitor has no mode yet, so start in Read
  // (they can pick a profile any time in Settings). The capture screen reads the same flag and opens the library.
  useEffect(() => {
    let flagged = false
    try {
      flagged = sessionStorage.getItem('anypage:open-lessons') === '1'
    } catch {
      /* storage unavailable */
    }
    if (flagged && !usePrefs.getState().lens) usePrefs.getState().set({ lens: 'read' })
  }, [])

  // "Open the sample page": the bundled page, in whichever mode was chosen (Read if none was).
  useEffect(() => {
    let flagged = false
    try {
      flagged = sessionStorage.getItem('anypage:open-sample') === '1'
      sessionStorage.removeItem('anypage:open-sample')
    } catch {
      /* storage unavailable */
    }
    if (!flagged) return
    if (!usePrefs.getState().lens) usePrefs.getState().set({ lens: 'read' })
    setPage(demoPage())
  }, [])

  // Going back to the profile picker closes any open panels.
  useEffect(() => {
    if (!lens) {
      setSettingsOpen(false)
    }
  }, [lens])

  const chooseLens = useCallback(
    (l: Lens) => {
      stopSpeaking()
      setPrefs({ lens: l, profile: null })
    },
    [setPrefs],
  )

  const newPage = useCallback(() => {
    stopSpeaking()
    setPage(null)
  }, [])

  const openSign = useCallback(() => {
    stopSpeaking()
    setSignOpen(true)
  }, [])

  const openAboutMe = useCallback(() => {
    stopSpeaking()
    setSettingsOpen(false)
    setAboutOpen(true)
  }, [])

  if (!lens) return <Onboarding onDone={() => undefined} onOpenSign={openSign} />

  return (
    <div className="app" data-lens={lens}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <Link className="brand" to="/" aria-label="AnyPage website">
          <Logo size={28} />
          <span className="brand-name">AnyPage</span>
        </Link>
        <div className="lens-row">
          <LensSwitcher lens={lens} onChange={chooseLens} />
        </div>
        <div className="topbar-actions">
          <button className="chip-btn chip-calm" onClick={() => setOverwhelmedOpen(true)} aria-label="Take a break or make things simpler">
            <I n="pause" size={18} />
            <span>Pause</span>
          </button>
          <button className="chip-btn" onClick={openSign} aria-label="Sign language">
            <I n="hand" size={18} />
            <span>Sign</span>
          </button>
          <button className="chip-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings">
            <I n="sliders" size={18} />
            <span>Settings</span>
          </button>
          {page && (
            <button className="chip-btn chip-primary" onClick={newPage} aria-label="New page">
              <PlusIcon size={18} />
              <span>New page</span>
            </button>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1} className="stage" key={page ? `${lens}-${page.id}` : 'capture'}>
        {!page && <CaptureView lens={lens} onPage={setPage} />}
        {page && lens === 'listen' && <ListenView page={page} onNewPage={newPage} />}
        {page && lens === 'read' && <ReadView page={page} />}
        {page && lens === 'tap' && <QuizView page={page} onNewPage={newPage} />}
        {page && lens === 'focus' && <FocusView page={page} onNewPage={newPage} onQuiz={() => chooseLens('tap')} />}
      </main>
      {dim > 0 && <div className="dim-overlay" style={{ opacity: dim / 100 }} aria-hidden="true" />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} onOpenAboutMe={openAboutMe} />}
      {aboutOpen && <AboutMeDialog onClose={() => setAboutOpen(false)} />}
      {signOpen && <SignDialog model={page?.model} onClose={() => setSignOpen(false)} />}
      {overwhelmedOpen && <OverwhelmedSheet onClose={() => setOverwhelmedOpen(false)} />}
    </div>
  )
}
