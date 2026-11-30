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

export const LAST_UPDATED = '1 October 2026'
