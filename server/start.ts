/**
 * Starts the production server:  npm run build && npm run build:server && npm start
 * Settings come from environment variables (or a .env file in the working folder):
 *   GEMINI_API_KEY   required for reading new photos and answering questions
 *   GEMINI_MODEL     optional
 *   PORT, HOST       default 8080 on all interfaces
 *   TRUST_PROXY=1    set when behind a reverse proxy / load balancer
 *   DIST_DIR         folder with the built site (default: ../dist next to this file)
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAppServer } from './node'

try {
  process.loadEnvFile('.env')
} catch {
  /* no .env file: use the real environment */
}

const env = process.env
const port = Number(env.PORT ?? 8080)
const host = env.HOST ?? '0.0.0.0'
const distDir = env.DIST_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')

if (!env.GEMINI_API_KEY) console.warn('Warning: GEMINI_API_KEY is not set. The site works, but reading new photos and asking questions will not.')

const server = createAppServer({ distDir, env, trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true' })

server.listen(port, host, () => {
  console.log(`AnyPage is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`)
})

function shutdown() {
  console.log('Shutting down…')
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 10_000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
