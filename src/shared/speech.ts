import { usePrefs } from './prefs'
import { detectLang, normalizeForSpeech, splitForSpeech } from './speechText'

/** Text-to-speech (chunked, cancellable, promise-based) and one-shot speech recognition. */

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

let gen = 0 // bumping this cancels any in-flight speak()

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices()
  const base = lang.slice(0, 2).toLowerCase()
  const chosen = usePrefs.getState().voiceURI
  const preferred = chosen ? voices.find((v) => v.voiceURI === chosen && v.lang.toLowerCase().startsWith(base)) : undefined
  if (preferred) return preferred
  return (
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase() && v.localService) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base))
  )
}

export interface SpeakOptions {
  rate?: number
  lang?: string
  /** Called with the character index (in the whitespace-normalized text) of the word being spoken. */
  onBoundary?: (charIndex: number) => void
}

/** Speak text; resolves true when finished, false if cancelled or interrupted. */
export async function speak(text: string, opts: SpeakOptions = {}): Promise<boolean> {
  if (!ttsSupported || !text.trim()) return true
  const myGen = ++gen
  speechSynthesis.cancel()
  // Say symbols as words and read each language in its own voice. If the text had to change, word positions no longer line up with
  // what is on screen, so read-along highlighting is skipped for it (the words are still read).
  const spokenText = normalizeForSpeech(text)
  const highlight = spokenText === text ? opts.onBoundary : undefined
  const preferredLang = opts.lang ?? usePrefs.getState().lang
  const normalized = spokenText.replace(/\s+/g, ' ')
  let cursor = 0
  for (const part of splitForSpeech(spokenText)) {
    if (myGen !== gen) return false
    const found = normalized.indexOf(part, cursor)
    const offset = found >= 0 ? found : cursor
    cursor = offset + part.length
    // Decide the voice per sentence, so a Hindi title followed by English instructions is read in two voices.
    const langUsed = detectLang(part, preferredLang)
    const ok = await new Promise<boolean>((resolve) => {
      const u = new SpeechSynthesisUtterance(part)
      u.rate = opts.rate ?? usePrefs.getState().speechRate
      u.lang = langUsed
      const v = pickVoice(u.lang)
      if (v) u.voice = v
      if (highlight) u.onboundary = (e) => e.name !== 'sentence' && highlight(offset + e.charIndex)
      // Some engines never fire onend (no voice, tab in background). Fall back to an estimate so narration cannot hang.
      const fallback = window.setTimeout(() => resolve(true), Math.max(2500, (part.length * 110) / u.rate + 2000))
      u.onend = () => (window.clearTimeout(fallback), resolve(true))
      u.onerror = (e) => {
        if (e.error !== 'interrupted' && e.error !== 'canceled') return // e.g. autoplay blocked: keep pace via the fallback timer
        window.clearTimeout(fallback)
        resolve(false)
      }
      speechSynthesis.speak(u)
    })
    if (!ok) return false
  }
  return myGen === gen
}

/** Changes every time something starts speaking or speech is stopped. Compare two readings to see if anything happened in between. */
export const speechGeneration = () => gen

export function stopSpeaking() {
  gen++
  if (ttsSupported) speechSynthesis.cancel()
}

// ---------- recognition ----------
interface Recognizer {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

const SRImpl: (new () => Recognizer) | undefined =
  typeof window !== 'undefined' ? ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition) : undefined

export const sttSupported = !!SRImpl

export interface Listener {
  /** Resolves with the transcript, or '' if nothing was heard or an error occurred. */
  result: Promise<string>
  stop(): void
}

/** Start listening for one utterance. Call stop() (e.g. on button release) to finish early. */
export function listen(lang = 'en-US'): Listener {
  if (!SRImpl) return { result: Promise.resolve(''), stop() {} }
  const rec = new SRImpl()
  rec.lang = lang
  rec.interimResults = false
  rec.maxAlternatives = 1
  rec.continuous = false
  let text = ''
  const result = new Promise<string>((resolve) => {
    rec.onresult = (e: any) => {
      text = Array.from(e.results as ArrayLike<any>)
        .map((r) => r[0].transcript)
        .join(' ')
    }
    rec.onerror = () => resolve('')
    rec.onend = () => resolve(text.trim())
  })
  try {
    rec.start()
  } catch {
    return { result: Promise.resolve(''), stop() {} }
  }
  return { result, stop: () => rec.stop() }
}
