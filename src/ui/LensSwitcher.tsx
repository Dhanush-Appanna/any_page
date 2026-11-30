import type { Lens } from '../shared/prefs'
import { LensIcon } from './Icons'

export const LENSES: { id: Lens; label: string; who: string; blurb: string }[] = [
  { id: 'listen', label: 'Listen', who: 'Blind or low vision', blurb: 'Hear pages read aloud, and ask questions with your voice.' },
  { id: 'read', label: 'Read', who: 'Deaf or hard of hearing', blurb: 'Clear text, key words and pictures. No sound needed. Sign to ask.' },
  { id: 'tap', label: 'Tap', who: 'Limb difference or motor needs', blurb: 'Quizzes with huge buttons. Answer by tap, voice, sign or switch.' },
  { id: 'focus', label: 'Focus', who: 'ADHD, dyslexia, learning differences', blurb: 'One small step at a time, with reading helpers and a calm look.' },
]

/** Phone: a bottom tab bar (thumb reach). Desktop: a centred segmented control in the header. */
export function LensSwitcher({ lens, onChange }: { lens: Lens; onChange: (l: Lens) => void }) {
  return (
    <nav className="lens-nav" aria-label="How do you want to use the page?">
      {LENSES.map((l) => (
        <button key={l.id} className="lens-tab" data-lens={l.id} aria-pressed={lens === l.id} onClick={() => onChange(l.id)} aria-label={`${l.label} mode`}>
          <LensIcon lens={l.id} size={22} />
          <span>{l.label}</span>
        </button>
      ))}
    </nav>
  )
}
