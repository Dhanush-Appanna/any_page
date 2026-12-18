/**
 * A small production web server: serves the built site from dist/ and the /api routes, with the same
 * security headers, caching and "unknown address returns 404" behaviour as the hosted setup.
 * Zero runtime dependencies, so it runs anywhere Node does.
 */
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { corsHeaders } from './cors'
import { handle, type ApiRoute } from './routes'
import { HSTS, SECURITY_HEADERS, cacheControlFor } from './headers'
import { normalizePath, parseRoute } from '../src/site/routes'

export interface ServerOptions {
  /** Folder produced by "npm run build". */
  distDir: string
  env: Record<string, string | undefined>
  /** Set when running behind a reverse proxy or load balancer that sets X-Forwarded-For (otherwise that header could be faked). */
  trustProxy?: boolean
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.xml', '.wasm', '.map', '.ico'])
const MAX_BODY_BYTES = 6_000_000
const API_METHOD: Record<ApiRoute, 'GET' | 'POST'> = { analyze: 'POST', ask: 'POST', health: 'GET' }

interface Cached {
  etag: string
  body: Buffer
  encoding: 'br' | 'gzip' | 'identity'
}

export function createAppServer(opts: ServerOptions): http.Server {
  const distDir = path.resolve(opts.distDir)
  const cache = new Map<string, Cached>()

  const baseHeaders = (req: IncomingMessage): Record<string, string> => {
    const h = { ...SECURITY_HEADERS }
    const https = (req.socket as { encrypted?: boolean } | null)?.encrypted || (opts.trustProxy && String(req.headers['x-forwarded-proto']).split(',')[0].trim() === 'https')
    if (https) h['Strict-Transport-Security'] = HSTS
    return h
  }

  const clientIp = (req: IncomingMessage) => {
    if (opts.trustProxy) {
      const fwd = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()
      if (fwd) return fwd
    }
    return req.socket?.remoteAddress ?? 'unknown'
  }

  function send(req: IncomingMessage, res: ServerResponse, status: number, body: string | Buffer, headers: Record<string, string>) {
    res.writeHead(status, { ...baseHeaders(req), ...headers, 'Content-Length': Buffer.byteLength(body) })
    res.end(req.method === 'HEAD' ? undefined : body)
  }

  const sendJson = (req: IncomingMessage, res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) =>
    send(req, res, status, JSON.stringify(body), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(req.headers.origin, opts.env.ALLOWED_ORIGINS), ...extra })

  /**
   * Reads a request body up to the limit. Past the limit it stops collecting (and resolves null) but keeps draining,
   * so the 413 reply can still be sent on a healthy connection; the reply closes the connection afterwards.
   */
  function readBody(req: IncomingMessage): Promise<Buffer | null> {
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      req.resume()
      return Promise.resolve(null)
    }
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = []
      let size = 0
      let over = false
      req.on('data', (chunk: Buffer) => {
        if (over) return
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          over = true
          chunks.length = 0
          resolve(null)
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => {
        if (!over) resolve(Buffer.concat(chunks))
      })
      req.on('error', reject)
    })
  }

  async function api(req: IncomingMessage, res: ServerResponse, pathname: string) {
    const name = pathname.slice('/api/'.length) as ApiRoute
    if (!Object.hasOwn(API_METHOD, name)) return sendJson(req, res, 404, { error: 'Not found.' })
    const want = API_METHOD[name]
    if (req.method === 'OPTIONS') return send(req, res, 204, '', corsHeaders(req.headers.origin, opts.env.ALLOWED_ORIGINS))
    if (req.method !== want) return sendJson(req, res, 405, { error: `${want} only.` }, { Allow: want })
    let body: unknown = {}
    if (want === 'POST') {
      const raw = await readBody(req)
      if (raw === null) return sendJson(req, res, 413, { error: 'That request is too large. Try a smaller photo.' }, { Connection: 'close' })
      try {
        body = JSON.parse(raw.toString('utf8') || '{}')
      } catch {
        return sendJson(req, res, 400, { error: 'That request could not be understood.' })
      }
    }
    const out = await handle(name, body, opts.env, clientIp(req))
    sendJson(req, res, out.status, out.body, out.headers)
  }

  /** Reads a file, compressing it once for browsers that accept it. */
  async function load(file: string, ext: string, acceptEncoding: string): Promise<{ etag: string; body: Buffer; encoding: Cached['encoding'] } | null> {
    let stat
    try {
      stat = await fs.stat(file)
      if (!stat.isFile()) return null
    } catch {
      return null
    }
    const wants = COMPRESSIBLE.has(ext) && stat.size > 512 && stat.size < 30_000_000 ? (/\bbr\b/.test(acceptEncoding) ? 'br' : /\bgzip\b/.test(acceptEncoding) ? 'gzip' : 'identity') : 'identity'
    const key = `${file}|${stat.mtimeMs}|${wants}`
    const hit = cache.get(key)
    if (hit) return hit
    const raw = await fs.readFile(file)
    const body =
      wants === 'br'
        ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })
        : wants === 'gzip'
          ? zlib.gzipSync(raw, { level: 6 })
          : raw
    const entry: Cached = { etag: `W/"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`, body, encoding: wants }
    // Keep the cache bounded: a site has a few hundred files, so this only guards against a runaway.
    if (cache.size > 2000) cache.clear()
    cache.set(key, entry)
    return entry
  }

  async function serveFile(req: IncomingMessage, res: ServerResponse, file: string, urlPath: string, status = 200): Promise<boolean> {
    const ext = path.extname(file).toLowerCase()
    const f = await load(file, ext, String(req.headers['accept-encoding'] ?? ''))
    if (!f) return false
    const headers: Record<string, string> = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': status === 200 ? cacheControlFor(urlPath) : 'no-store',
      ETag: f.etag,
      Vary: 'Accept-Encoding',
    }
    if (f.encoding !== 'identity') headers['Content-Encoding'] = f.encoding
    if (status === 200 && req.headers['if-none-match'] === f.etag) {
      res.writeHead(304, { ...baseHeaders(req), ...headers })
      res.end()
      return true
    }
    send(req, res, status, f.body, headers)
    return true
  }

  async function site(req: IncomingMessage, res: ServerResponse, pathname: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'Method not allowed', { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' })

    const target = pathname === '/' ? '/index.html' : pathname
    const file = path.join(distDir, target)
    // Never serve anything outside the build folder.
    if (file !== distDir && !file.startsWith(distDir + path.sep)) return send(req, res, 400, 'Bad request', { 'Content-Type': 'text/plain; charset=utf-8' })

    if (await serveFile(req, res, file, pathname)) return

    // Not a file. Files have an extension; anything else is a page address the app handles.
    if (path.extname(pathname)) return send(req, res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })

    const clean = normalizePath(pathname)
    if (parseRoute(clean) !== 'notfound') {
      if (clean !== pathname) {
        // "/Privacy/" -> "/privacy": one address per page.
        res.writeHead(308, { ...baseHeaders(req), Location: clean })
        return void res.end()
      }
      if (await serveFile(req, res, path.join(distDir, 'index.html'), '/index.html')) return
    }
    // Unknown address: the same app, which shows its "page not found" screen, with a real 404 status.
    if (await serveFile(req, res, path.join(distDir, '404.html'), '/404.html', 404)) return
    if (await serveFile(req, res, path.join(distDir, 'index.html'), '/index.html', 404)) return
    send(req, res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' })
  }

  return http.createServer((req, res) => {
    let pathname: string
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
    } catch {
      return send(req, res, 400, 'Bad request', { 'Content-Type': 'text/plain; charset=utf-8' })
    }
    if (pathname.includes('\0')) return send(req, res, 400, 'Bad request', { 'Content-Type': 'text/plain; charset=utf-8' })
    const run = pathname.startsWith('/api/') ? api(req, res, pathname) : site(req, res, pathname)
    run.catch((e) => {
      console.error('[server] unexpected', e instanceof Error ? (e.stack ?? e.message) : e)
      if (!res.headersSent) sendJson(req, res, 500, { error: 'Something went wrong on the server.' })
      else res.destroy()
    })
  })
}
