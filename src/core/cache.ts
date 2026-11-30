import { get, set, del, keys, entries } from 'idb-keyval'
import { parsePageModel, type PageModel } from './pageModel'

const PREFIX = 'page:'

export interface SavedPage {
  id: string
  savedAt: number
  model: PageModel
  /** Small JPEG thumbnail as data URL (optional). */
  thumb?: string
}

/** SHA-256 hex of the image, so retaking the same photo never spends API quota. */
export async function hashBase64(b64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function loadPage(id: string): Promise<SavedPage | undefined> {
  try {
    return await get<SavedPage>(PREFIX + id)
  } catch {
    return undefined
  }
}

export async function savePage(p: SavedPage): Promise<void> {
  try {
    await set(PREFIX + p.id, p)
  } catch {
    /* storage may be unavailable (private mode); the app still works */
  }
}

export async function listPages(): Promise<SavedPage[]> {
  try {
    const all = await entries<string, SavedPage>()
    return all
      .filter(([k]) => typeof k === 'string' && k.startsWith(PREFIX))
      .map(([, v]) => ({ ...v, model: parsePageModel(v.model) }))
      .sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

export async function deletePage(id: string): Promise<void> {
  try {
    await del(PREFIX + id)
  } catch {}
}

export async function countPages(): Promise<number> {
  try {
    return (await keys()).filter((k) => String(k).startsWith(PREFIX)).length
  } catch {
    return 0
  }
}
