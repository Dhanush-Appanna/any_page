/** Remembers which steps of a page a student has finished (on this device only). */
/** Steps are numbered, so each way of cutting the page (Easy Read, or 1, 2 or 3 sentences per step) keeps its own list. */
const key = (pageId: string, easy: boolean, stepSize: number) => `anypage:progress:${pageId}:${easy ? 'easy' : 'full'}${easy || stepSize === 2 ? '' : `-${stepSize}`}`

export function loadDone(pageId: string, easy: boolean, stepSize = 2): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(pageId, easy, stepSize)) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function saveDone(pageId: string, easy: boolean, done: string[], stepSize = 2) {
  try {
    localStorage.setItem(key(pageId, easy, stepSize), JSON.stringify(done))
  } catch {
    /* storage unavailable: progress just isn't remembered */
  }
}
