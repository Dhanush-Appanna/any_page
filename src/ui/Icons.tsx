import { useId, type ReactNode } from 'react'
import type { Lens } from '../shared/prefs'

/** Consistent stroke icons (24px grid) so navigation looks the same on every device, unlike emoji. */
function Svg({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

const PATHS: Record<Lens, ReactNode> = {
  listen: (
    <>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5z" />
      <path d="M15.5 8.6a4.8 4.8 0 0 1 0 6.8" />
      <path d="M18.4 5.7a8.8 8.8 0 0 1 0 12.6" />
    </>
  ),
  read: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  tap: (
    <>
      <path d="M9 11.5V5.5a1.9 1.9 0 0 1 3.8 0v5" />
      <path d="M12.8 10.5a1.9 1.9 0 0 1 3.7.4v1.1a1.9 1.9 0 0 1 3.5.6v3.4c0 3.3-2.4 5.5-5.6 5.5h-1.6c-2 0-3.3-.8-4.4-2.3L5 15.5a1.7 1.7 0 0 1 2.6-2.1L9 15" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
}

export function LensIcon({ lens, size }: { lens: Lens; size?: number }) {
  return <Svg size={size}>{PATHS[lens]}</Svg>
}

export function LeafIcon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" />
      <path d="M5 19c2-4 5-7 9-9" />
    </Svg>
  )
}

export function PlusIcon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

export function ImageIcon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-5-5-8 8" />
    </Svg>
  )
}

export function SparkIcon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
    </Svg>
  )
}

export function MicIcon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </Svg>
  )
}

const EXTRA = {
  camera: (
    <>
      <path d="M4 8a2 2 0 0 1 2-2h1.5l1-1.5h7l1 1.5H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8z" />
      <circle cx="12" cy="12.5" r="3.5" />
    </>
  ),
  steps: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  ruler: (
    <>
      <path d="M3 9h18v6H3z" />
      <path d="M7 9v3M11 9v2M15 9v3M19 9v2" />
    </>
  ),
  type: <path d="M4 7V5h16v2M12 5v14M9 19h6" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
  refresh: <path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 15M20 20v-5h-5" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  play: <path d="M8 5v14l11-7z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  prev: <path d="M19 5 9 12l10 7V5zM5 5v14" />,
  next: <path d="M5 5l10 7-10 7V5zM19 5v14" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  speaker: PATHS.listen,
  hand: PATHS.tap,
  target: PATHS.focus,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  book: (
    <>
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z" />
      <path d="M4 19a2 2 0 0 1 2-2h13" />
    </>
  ),
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  pin: <path d="M12 16v6M8 3h8l-1.5 6L18 12.5V15H6v-2.5L9.5 9 8 3z" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  card: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="M5.8 16.2c.6-1.4 1.8-2 3.2-2s2.6.6 3.2 2M14.5 10h4M14.5 13.5h4" />
    </>
  ),
  print: <path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
} as const

export type IconName = keyof typeof EXTRA

/** Inline icon for buttons. Decorative: the button text carries the meaning. */
export function I({ n, size = 18 }: { n: IconName; size?: number }) {
  return <Svg size={size}>{EXTRA[n]}</Svg>
}

/** The AnyPage mark: a page with a folded corner and a spark of attention. */
export function Logo({ size = 32 }: { size?: number }) {
  const gradId = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd45e" />
          <stop offset="1" stopColor="#ff8a4c" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${gradId})`} />
      <path d="M15 11h13l7 7v19a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z" fill="#fff" />
      <path d="M28 11v5a2 2 0 0 0 2 2h5" fill="#ffe2b8" />
      <rect x="17" y="24" width="14" height="2.6" rx="1.3" fill="#1b2540" />
      <rect x="17" y="30" width="10" height="2.6" rx="1.3" fill="#1b2540" opacity=".55" />
      <circle cx="35" cy="35" r="6" fill="#1b2540" />
      <path d="m32.4 35 2 2 3.4-3.8" stroke="#ffd45e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}
