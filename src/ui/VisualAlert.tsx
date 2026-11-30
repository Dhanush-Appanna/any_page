import { useCallback, useEffect, useRef, useState } from 'react'
import { haptic } from '../shared/haptics'
import { I } from './Icons'

/** Every alert in the Read lens is visual (edge flash + banner) and haptic - never sound-only. */
export function useVisualAlert() {
  const [message, setMessage] = useState('')
  const [flash, setFlash] = useState(0)
  const timer = useRef(0)

  const notify = useCallback((text: string, kind: 'info' | 'warn' = 'info') => {
    setMessage(text)
    setFlash((n) => n + 1)
    if (kind === 'warn') haptic.alert()
    else haptic.gentle()
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 6000)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const node = (
    <>
      {flash > 0 && <div key={flash} className="edge-flash" aria-hidden="true" />}
      <div className="banner" role="alert" hidden={!message}>
        {message}
        <button className="banner-close" onClick={() => setMessage('')} aria-label="Dismiss alert">
          <I n="close" />
        </button>
      </div>
    </>
  )
  return { notify, node }
}
