import { withBase } from '../site/base'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Logo } from './Icons'
import '../site/site.css'

/**
 * Last line of defence: if something unexpected breaks, show a calm page with a way forward
 * instead of a blank screen. Saved pages are not touched.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AnyPage crashed:', error, info.componentStack)
  }

  /** Bad saved settings are the one thing that could make the app fail again on every start, so offer to clear them. */
  resetSettings = () => {
    try {
      localStorage.removeItem('anypage:prefs')
    } catch {
      /* storage unavailable: reloading is all we can do */
    }
    window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="site">
        <div className="crash" role="alert">
          <div className="crash-card">
            <Logo size={36} />
            <h1>Something went wrong.</h1>
            <p>Sorry about that. Your saved pages are safe on this device. Try loading the page again. If it keeps happening, resetting your settings usually fixes it.</p>
            <div className="crash-actions">
              <button className="s-btn s-primary" onClick={() => window.location.reload()}>
                Reload the page
              </button>
              <button className="s-btn s-ghost" onClick={this.resetSettings}>
                Reset settings and reload
              </button>
              <a className="s-btn s-ghost" href={withBase('/')}>
                Go to the home page
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }
}
