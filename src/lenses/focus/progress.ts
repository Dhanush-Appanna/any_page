/** Remembers which steps of a page a student has finished (on this device only). */
const key = (pageId: string, easy: boolean) => `anypage:progress:${pageId}:${easy ? 'easy' : 'full'}`

export function loadDone(pageId: string, easy: boolean): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(pageId, easy)) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function saveDone(pageId: string, easy: boolean, done: string[]) {
  try {
    localStorage.setItem(key(pageId, easy), JSON.stringify(done))
  } catch {
    /* storage unavailable: progress just isn't remembered */
  }
}
