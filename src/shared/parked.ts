import { useSyncExternalStore } from 'react'

/**
 * "Park a thought": write down a distraction or a worry, put it aside, and see it again at the end.
 *
 * For ADHD it moves a stray thought out of working memory so it stops pulling attention ("don't rely on memory").
 * For anxiety it is a small version of worry postponement: noticing a worry and choosing to come back to it later,
 * a technique with research support. Thoughts stay on this device only and are never sent anywhere.
 */

export interface ParkedThought {
  id: string
  text: string
  at: number
}

export const MAX_PARKED = 50
export const MAX_LENGTH = 200
const KEY = 'anypage:parked'

/** Adds a thought (tidied and shortened). Empty text is ignored. Only the newest MAX_PARKED are kept. */
export function addThought(list: ParkedThought[], text: string, now = Date.now()): ParkedThought[] {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH)
  if (!clean) return list
  return [...list, { id: `${now.toString(36)}-${list.length}`, text: clean, at: now }].slice(-MAX_PARKED)
}

export function removeThought(list: ParkedThought[], id: string): ParkedThought[] {
  return list.filter((t) => t.id !== id)
}

/** Reads what was saved, ignoring anything broken. */
export function parseParked(raw: string | null): ParkedThought[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return v
      .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string' && t.text.trim())
      .map((t) => ({ id: t.id, text: String(t.text).slice(0, MAX_LENGTH), at: Number(t.at) || 0 }))
      .slice(-MAX_PARKED)
  } catch {
    return []
  }
}

let list: ParkedThought[] | null = null
const subs = new Set<() => void>()

function read(): ParkedThought[] {
  if (list) return list
  try {
    list = parseParked(localStorage.getItem(KEY))
  } catch {
    list = []
  }
  return list
}

function write(next: ParkedThought[]) {
  list = next
  try {
    if (next.length) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable: thoughts last until the page is closed */
  }
  subs.forEach((f) => f())
}

export const parkedStore = {
  get: read,
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
  add: (text: string) => write(addThought(read(), text)),
  remove: (id: string) => write(removeThought(read(), id)),
  clear: () => write([]),
}

export function useParked(): ParkedThought[] {
  return useSyncExternalStore(parkedStore.subscribe, parkedStore.get, () => [])
}
