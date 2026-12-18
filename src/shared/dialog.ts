import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

/** True while any dialog is open, so that page-wide shortcuts (arrows, space, A to D) leave the page behind it alone. */
export const isDialogOpen = () => document.querySelector('[role="dialog"][aria-modal="true"]') !== null

/**
 * Everything a modal dialog needs: takes focus when it opens (an element marked data-autofocus first), keeps Tab inside,
 * closes on Escape, and gives focus back to whatever opened it.
 */
export function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose)
  close.current = onClose

  // Runs once per opening. Depending on onClose here would pull focus back to the top on every re-render.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const box = ref.current
    ;(box?.querySelector<HTMLElement>('[data-autofocus]') ?? box)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close.current()
      if (e.key !== 'Tab' || !box) return
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0)
      if (!items.length) return e.preventDefault()
      const at = document.activeElement
      const outside = !box.contains(at)
      if (e.shiftKey && (outside || at === box || at === items[0])) {
        e.preventDefault()
        items[items.length - 1].focus()
      } else if (!e.shiftKey && (outside || at === items[items.length - 1])) {
        e.preventDefault()
        items[0].focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [ref])
}
