import { useEffect, useRef, useState, type ReactNode } from 'react'
import { I, Logo } from '../ui/Icons'
import { Link } from './router'
import { CONTACT_EMAIL } from './config'
import { promptInstall, useCanInstall } from './install'
import './site.css'

const NAV = [
  ['Modes', '/#modes'],
  ['Lessons', '/#lessons'],
  ['Sign', '/#sign'],
  ['FAQ', '/#faq'],
] as const

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        menuBtn.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="nav">
      <div className="container nav-row">
        <Link className="nav-brand" to="/" aria-label="AnyPage home" onClick={close}>
          <Logo size={30} />
          <span>AnyPage</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          {NAV.map(([label, to]) => (
            <Link key={to} to={to}>
              {label}
            </Link>
          ))}
        </nav>
        <button ref={menuBtn} className="s-btn s-ghost nav-menu-btn" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          <I n={open ? 'close' : 'menu'} size={20} />
          <span className="sr-only">{open ? 'Close menu' : 'Menu'}</span>
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Main">
          <div className="container">
            {NAV.map(([label, to]) => (
              <Link key={to} to={to} onClick={close}>
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  )
}

export function InstallButton({ className = 's-btn s-ghost' }: { className?: string }) {
  const can = useCanInstall()
  if (!can) return null
  return (
    <button className={className} onClick={() => void promptInstall()}>
      <I n="download" size={18} /> Install app
    </button>
  )
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container footer-bar">
        <div className="footer-left">
          <Link className="nav-brand" to="/" aria-label="AnyPage home">
            <Logo size={24} />
            <span>AnyPage</span>
          </Link>
          <span className="footer-note">Prototype learning tool — check schoolwork with a teacher.</span>
        </div>
        <nav className="footer-inline" aria-label="Legal and info">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/accessibility">Accessibility</Link>
          <Link to="/credits">Credits</Link>
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>}
          <InstallButton className="s-btn s-ghost footer-install" />
        </nav>
      </div>
    </footer>
  )
}

/** Page frame shared by the home page and the policy pages. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <SiteHeader />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
