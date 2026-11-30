import { lazy, Suspense, useEffect, useRef } from 'react'
import type { PageModel } from '../core/pageModel'

const SignPanel = lazy(() => import('../sign/SignPanel'))

/** The sign tool as a dialog, reachable from the top bar on every screen. `model` is set when a page is open. */
export function SignDialog({ model, onClose }: { model?: PageModel; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-label="Sign language" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <Suspense fallback={<p className="muted">Loading sign recognition…</p>}>
          <SignPanel model={model} onClose={onClose} />
        </Suspense>
      </div>
    </div>
  )
}
