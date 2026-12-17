import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { I, Logo } from '../ui/Icons'
import { Link } from './router'
import { CONTACT_EMAIL } from './config'
import { promptInstall, useCanInstall } from './install'
import './site.css'

const NAV = [
  ['Modes', '/#modes'],
  ['Lessons', '/#lessons'],
  ['How it works', '/#how'],
  ['Questions', '/#faq'],
] as const

/** A pill link with a round arrow button at its end: the site's secondary action. */
export function GoLink({ children, className = '', ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link className={`go ${className}`.trim()} {...rest}>
      <span>{children}</span>
      <i aria-hidden="true">
        <I n="arrow" size={20} />
      </i>
    </Link>
  )
}

function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [stuck, setStuck] = useState(false)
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

  // The header sits on the coloured panel at the top of the page and turns solid once the page moves under it.
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`nav${stuck || open ? ' solid' : ''}`}>
      <div className="nav-row">
        <Link className="nav-brand" to="/" aria-label="AnyPage home" onClick={close}>
          <Logo size={36} />
          <span>AnyPage</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          {NAV.map(([label, to]) => (
            <Link key={to} to={to}>
              {label}
            </Link>
          ))}
        </nav>
        <Link className="s-btn s-coral nav-cta" to="/app" onClick={close}>
          Open the app
        </Link>
        <button ref={menuBtn} className="nav-menu-btn" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          <I n={open ? 'close' : 'menu'} size={24} />
          <span className="sr-only">{open ? 'Close menu' : 'Menu'}</span>
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Main">
          {NAV.map(([label, to]) => (
            <Link key={to} to={to} onClick={close}>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}

function InstallButton() {
  const can = useCanInstall()
  if (!can) return null
  return (
    <button className="s-btn s-ghost" onClick={() => void promptInstall()}>
      <I n="download" size={18} /> Install app
    </button>
  )
}

function SiteFooter() {
  return (
    <footer className="panel footer">
      <div className="footer-brand">
        <Link className="nav-brand" to="/" aria-label="AnyPage home">
          <Logo size={36} />
          <span>AnyPage</span>
        </Link>
        <p>A student-built prototype. Check important schoolwork with a teacher.</p>
        <InstallButton />
      </div>
      <nav aria-label="Use AnyPage">
        <h2>Use AnyPage</h2>
        <Link to="/app">Open the app</Link>
        <Link to="/app?open=lessons">Lessons</Link>
        <Link to="/app?open=sign">Sign camera</Link>
        <Link to="/app?open=sample">Sample page</Link>
      </nav>
      <nav aria-label="About AnyPage">
        <h2>About</h2>
        <Link to="/accessibility">Accessibility</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/credits">Credits</Link>
        {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>}
      </nav>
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
