/**
 * Settings the person who publishes the site can change without touching code.
 * Set them as environment variables when building (see .env.example); all are optional.
 */

declare const __SITE_URL__: string

/** Public address of the site, no trailing slash, for example "https://anypage.example.org". Empty if not set. */
export const SITE_URL: string = (typeof __SITE_URL__ === 'string' ? __SITE_URL__ : '').replace(/\/+$/, '')

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}

/** Where people can send feedback, accessibility problems and privacy questions. Shown only when set. */
export const CONTACT_EMAIL: string = (env.VITE_CONTACT_EMAIL ?? '').trim()

/** The person or organisation running this copy of the site, used in the privacy policy and terms. */
export const OPERATOR: string = (env.VITE_OPERATOR_NAME ?? '').trim()

/**
 * Address of the AnyPage API when it is hosted somewhere else (for example "https://anypage.netlify.app").
 * Empty means "same place as the site", which is right for Vercel, Netlify and npm start.
 */
export const API_URL: string = (env.VITE_API_URL ?? '').trim().replace(/\/+$/, '')

declare const __STATIC_HOST__: boolean

/** False on a files-only host such as GitHub Pages with no API address: new photos cannot be read there, everything else works. */
export const AI_AVAILABLE: boolean = Boolean(API_URL) || !(typeof __STATIC_HOST__ === 'boolean' && __STATIC_HOST__)

export const LAST_UPDATED = '1 October 2026'
