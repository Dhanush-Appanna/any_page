import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
// Devanagari only (loaded by the browser only when Hindi text appears), so Hindi lessons look right on every device.
import '@fontsource/noto-sans-devanagari/devanagari-400.css'
import '@fontsource/noto-sans-devanagari/devanagari-700.css'
import { App } from './App'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { startRouter } from './site/router'
import { listenForInstallPrompt } from './site/install'
import './styles.css'
import './focus.css'
import './polish.css'
import './theme.css'
import './settings.css'
import './calm.css'
import './lessons.css'

// Old "#/app" links keep working, and "/app?open=lessons" is turned into the flag the app reads.
startRouter()
// The browser offers "install" only once and early, so listen from the start.
listenForInstallPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
