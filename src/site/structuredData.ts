import { ROUTES } from './routes'
import { SITE_URL } from './config'

/** Describes the site to search engines. Only facts that are true of the app today. */
export const HOME_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'AnyPage',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Any device with a modern web browser',
  description: ROUTES.home.description,
  ...(SITE_URL ? { url: SITE_URL } : {}),
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  isAccessibleForFree: true,
  inLanguage: ['en', 'hi', 'es', 'fr', 'de', 'ar'],
  accessibilityFeature: ['alternativeText', 'highContrastDisplay', 'largePrint', 'readingOrder'],
  audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
}
