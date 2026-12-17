import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { usePrefs, type PrefsData, type Tint } from '../shared/prefs'
import { PROFILES, profileById } from '../shared/profiles'
import { ttsSupported, speak } from '../shared/speech'
import { deletePage, listPages } from '../core/cache'
import { I } from './Icons'

/* ---------- small, accessible form controls ---------- */
function Toggle({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="row">
      <label htmlFor={id} className="row-text">
        <strong>{label}</strong>
        {help && <small>{help}</small>}
      </label>
      <input id={id} type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  )
}

function Segmented<T extends string | number>({
  label,
  help,
  value,
  options,
  onChange,
}: {
  label: string
  help?: string
  value: T
  options: { v: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <fieldset className="row row-stack">
      <legend className="row-text">
        <strong>{label}</strong>
        {help && <small>{help}</small>}
      </legend>
      <div className="seg">
        {options.map((o) => (
          <label key={String(o.v)} className={value === o.v ? 'on' : ''}>
            <input type="radio" name={label} checked={value === o.v} onChange={() => onChange(o.v)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Slider({
  label,
  help,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  help?: string
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  const id = useId()
  return (
    <div className="row row-stack">
      <label htmlFor={id} className="row-text">
        <strong>
          {label}: <output htmlFor={id}>{format(value)}</output>
        </strong>
        {help && <small>{help}</small>}
      </label>
      <input id={id} type="range" className="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

function SelectRow({ label, help, value, onChange, children }: { label: string; help?: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  const id = useId()
  return (
    <div className="row row-stack">
      <label htmlFor={id} className="row-text">
        <strong>{label}</strong>
        {help && <small>{help}</small>}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  )
}

const INTERESTS = ['Dinosaurs', 'Space', 'Football', 'Animals', 'Cars', 'Music', 'Drawing', 'Video games', 'Trains']

/** A topic the student likes. Explanations can use it as a comparison: a bridge to new ideas, never a reward. */
function InterestRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className="row row-stack">
      <label htmlFor={id} className="row-text">
        <strong>My interest</strong>
        <small>Used for relatable comparisons in Focus mode (optional).</small>
      </label>
      <input id={id} className="select" type="text" maxLength={40} value={value} placeholder="For example: dinosaurs" onChange={(e) => onChange(e.target.value)} />
      <div className="seg">
        {INTERESTS.map((t) => (
          <label key={t} className={value === t ? 'on' : ''}>
            <input type="radio" name="interest-quick" checked={value === t} onChange={() => onChange(t)} />
            <span>{t}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

function Group({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="group" open={open}>
      <summary>{title}</summary>
      <div className="group-body">{children}</div>
    </details>
  )
}

const LANGS: [string, string][] = [
  ['en-US', 'English'],
  ['hi-IN', 'हिन्दी (Hindi)'],
  ['es-ES', 'Español (Spanish)'],
  ['fr-FR', 'Français (French)'],
  ['de-DE', 'Deutsch (German)'],
  ['ar-SA', 'العربية (Arabic)'],
]

export function SettingsPanel({ onClose, onOpenAboutMe }: { onClose: () => void; onOpenAboutMe?: () => void }) {
  const p = usePrefs()
  const set = (v: Partial<PrefsData>) => p.set(v)
  const ref = useRef<HTMLDivElement>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [confirmClear, setConfirmClear] = useState(false)
  const [cleared, setCleared] = useState<number | null>(null)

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

  useEffect(() => {
    if (!ttsSupported) return
    const load = () => setVoices(speechSynthesis.getVoices())
    load()
    speechSynthesis.addEventListener('voiceschanged', load)
    return () => speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

  const langBase = p.lang.slice(0, 2).toLowerCase()
  const voicesForLang = voices.filter((v) => v.lang.toLowerCase().startsWith(langBase))
  const profile = profileById(p.profile)

  async function clearPages() {
    const all = await listPages()
    await Promise.all(all.map((x) => deletePage(x.id)))
    window.dispatchEvent(new Event('anypage:pages-changed'))
    setCleared(all.length)
    setConfirmClear(false)
  }

  function resetAll() {
    const lens = usePrefs.getState().lens
    p.reset()
    usePrefs.getState().set({ lens })
  }

  return (
    <div className="dialog-backdrop drawer-backdrop" onClick={onClose}>
      <div ref={ref} className="drawer" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2 id="settings-title">Settings</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close settings">
            <I n="close" /> Close
          </button>
        </div>

        <div className="drawer-body">
          <Group title="Quick setup" open>
            <SelectRow
              label="Profile preset"
              help={profile ? profile.label : 'Custom settings.'}
              value={p.profile ?? ''}
              onChange={(id) => {
                const pr = PROFILES.find((x) => x.id === id)
                if (pr) p.applyProfile(pr.id, pr.lens, pr.settings)
              }}
            >
              <option value="" disabled>
                Custom
              </option>
              {PROFILES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </SelectRow>
            <Toggle label="Calm mode" checked={p.calm} onChange={(v) => set({ calm: v })} />
            {onOpenAboutMe && (
              <button className="btn" onClick={onOpenAboutMe}>
                <I n="card" /> About me card
              </button>
            )}
          </Group>

          <Group title="Display" open>
            <Slider label="Text size" value={p.textScale} min={0.85} max={1.75} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ textScale: v })} />
            <Segmented label="Button size" value={p.targets} onChange={(v) => set({ targets: v })} options={[{ v: 'standard', label: 'Standard' }, { v: 'large', label: 'Large' }, { v: 'xl', label: 'XL' }]} />
            <Toggle label="Easy-read font" checked={p.dyslexiaFont} onChange={(v) => set({ dyslexiaFont: v })} />
            <Toggle label="High contrast" checked={p.contrast} onChange={(v) => set({ contrast: v })} />
            <SelectRow label="Background tint" value={p.tint} onChange={(v) => set({ tint: v as Tint })}>
              <option value="none">Plain</option>
              <option value="cream">Cream</option>
              <option value="blue">Blue</option>
              <option value="green">Green</option>
              <option value="rose">Rose</option>
            </SelectRow>
            <Segmented label="Spacing" value={p.spacing} onChange={(v) => set({ spacing: v })} options={[{ v: 'normal', label: 'Normal' }, { v: 'relaxed', label: 'Relaxed' }, { v: 'loose', label: 'Wide' }]} />
            <Slider label="Dim screen" value={p.dim} min={0} max={60} step={5} format={(v) => (v === 0 ? 'Off' : `${v}%`)} onChange={(v) => set({ dim: v })} />
          </Group>

          <Group title="Voice & reading">
            <SelectRow label="Language" value={p.lang} onChange={(v) => set({ lang: v, voiceURI: '' })}>
              {LANGS.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </SelectRow>
            {ttsSupported && (
              <SelectRow label="Voice" value={p.voiceURI} onChange={(v) => set({ voiceURI: v })}>
                <option value="">Automatic</option>
                {voicesForLang.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </SelectRow>
            )}
            {ttsSupported && voicesForLang.length === 0 && voices.length > 0 && (
              <p className="row-note" role="note">
                No installed voice for this language.
              </p>
            )}
            <Slider label="Speed" value={p.speechRate} min={0.6} max={1.8} step={0.1} format={(v) => `${v.toFixed(1)}×`} onChange={(v) => set({ speechRate: v })} />
            {ttsSupported && (
              <button className="btn" onClick={() => void speak('This is how AnyPage sounds.', { rate: p.speechRate, lang: p.lang })}>
                <I n="speaker" /> Test voice
              </button>
            )}
            <Toggle label="Auto-read (Listen)" checked={p.autoRead} onChange={(v) => set({ autoRead: v })} />
            <Toggle label="Voice input" checked={p.voiceInput} onChange={(v) => set({ voiceInput: v })} />
            <Toggle label="Sounds" checked={p.sounds} onChange={(v) => set({ sounds: v })} />
            <Toggle label="Vibration" checked={p.haptics} onChange={(v) => set({ haptics: v })} />
            <Toggle label="Simple words (Read)" checked={p.plainLanguage} onChange={(v) => set({ plainLanguage: v })} />
          </Group>

          <Group title="Focus & quiz">
            <Segmented label="Sentences per step" value={p.stepSize} onChange={(v) => set({ stepSize: v })} options={[{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }]} />
            <Toggle label="Easy Read" checked={p.easyRead} onChange={(v) => set({ easyRead: v })} />
            <Toggle label="Reading line" checked={p.ruler} onChange={(v) => set({ ruler: v })} />
            <Toggle label="Read-along highlight" checked={p.readAlong} onChange={(v) => set({ readAlong: v })} />
            <Toggle label="Key-word pills" checked={p.termPills} onChange={(v) => set({ termPills: v })} />
            <Toggle label="Explain idioms" checked={p.literalHelp} onChange={(v) => set({ literalHelp: v })} />
            <Toggle label="Mood check-in" checked={p.checkIn} onChange={(v) => set({ checkIn: v })} />
            <Toggle label="Start small" checked={p.taskStarter} onChange={(v) => set({ taskStarter: v })} />
            <Toggle label="Park a thought" checked={p.parkThoughts} onChange={(v) => set({ parkThoughts: v })} />
            <Toggle label="Show next step" checked={p.showNext} onChange={(v) => set({ showNext: v })} />
            <InterestRow value={p.interest} onChange={(v) => set({ interest: v })} />
            <Segmented label="Focus sprint" value={p.sprintMinutes} onChange={(v) => set({ sprintMinutes: v })} options={[{ v: 0, label: 'Off' }, { v: 5, label: '5m' }, { v: 10, label: '10m' }, { v: 15, label: '15m' }]} />
            <Segmented label="Sprint display" value={p.sprintDisplay} onChange={(v) => set({ sprintDisplay: v })} options={[{ v: 'bar', label: 'Bar' }, { v: 'numbers', label: 'Time' }, { v: 'hidden', label: 'Hidden' }]} />
            <Segmented label="Quiz tries" value={p.maxAttempts} onChange={(v) => set({ maxAttempts: v })} options={[{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }]} />
            <Toggle label="Quiz hints" checked={p.showHints} onChange={(v) => set({ showHints: v })} />
            <Toggle label="Steady taps" checked={p.steadyTaps} onChange={(v) => set({ steadyTaps: v })} help="Tap to pick, then Check." />
          </Group>

          <Group title="Sign language">
            <Segmented label="Hold speed" value={p.signSpeed} onChange={(v) => set({ signSpeed: v })} options={[{ v: 'quick', label: 'Quick' }, { v: 'normal', label: 'Normal' }, { v: 'slow', label: 'Slow' }]} />
            <Segmented label="Sensitivity" value={p.signSensitivity} onChange={(v) => set({ signSensitivity: v })} options={[{ v: 'relaxed', label: 'Relaxed' }, { v: 'balanced', label: 'Balanced' }, { v: 'strict', label: 'Strict' }]} />
          </Group>

          <Group title="Data">
            <p className="row-note">Saved pages stay in this browser.</p>
            {confirmClear ? (
              <div className="confirm">
                <span>Delete all saved pages?</span>
                <button className="btn btn-primary" onClick={() => void clearPages()}>
                  Yes, delete
                </button>
                <button className="btn" onClick={() => setConfirmClear(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button className="btn" onClick={() => setConfirmClear(true)}>
                Clear saved pages
              </button>
            )}
            {cleared !== null && (
              <p className="row-note" role="status">
                {cleared === 0 ? 'There were no saved pages.' : `Deleted ${cleared} saved ${cleared === 1 ? 'page' : 'pages'}.`}
              </p>
            )}
            <button className="btn" onClick={resetAll}>
              Reset settings
            </button>
            <button className="btn" onClick={() => set({ lens: null })}>
              Switch profile
            </button>
          </Group>
        </div>

        <footer className="drawer-foot">
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  )
}
