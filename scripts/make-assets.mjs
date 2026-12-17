// Generates the brand icons and the social-share image from the same logo the site uses.
// Run with: node scripts/make-assets.mjs   (the PNGs are committed, so this is only needed when the logo changes)
import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')
mkdirSync(pub, { recursive: true })

// Same artwork as <Logo /> in src/ui/Icons.tsx, on a 48 x 48 grid.
const GRADIENT = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd45e"/><stop offset="1" stop-color="#ee6f5c"/></linearGradient></defs>`
const GLYPH = `
  <path d="M15 11h13l7 7v19a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z" fill="#fff"/>
  <path d="M28 11v5a2 2 0 0 0 2 2h5" fill="#ffe2b8"/>
  <rect x="17" y="24" width="14" height="2.6" rx="1.3" fill="#1f3d4a"/>
  <rect x="17" y="30" width="10" height="2.6" rx="1.3" fill="#1f3d4a" opacity=".55"/>
  <circle cx="35" cy="35" r="6" fill="#1f3d4a"/>
  <path d="m32.4 35 2 2 3.4-3.8" stroke="#ffd45e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`

/** Rounded tile (browser tab, "any" icons). */
const tileSvg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${GRADIENT}<rect width="48" height="48" rx="13" fill="url(#g)"/>${GLYPH}</svg>`

/** Full-bleed square with the glyph kept inside the central safe zone (maskable icon, iOS home screen). */
const bleedSvg = (size, scale) => {
  const off = (48 - 48 * scale) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${GRADIENT}<rect width="48" height="48" fill="url(#g)"/><g transform="translate(${off} ${off}) scale(${scale})">${GLYPH}</g></svg>`
}

// The heading typeface of the site (SIL Open Font License), so the picture looks the same whoever runs this.
const fontFiles = [join(root, 'scripts/fonts/BricolageGrotesque-SemiBold.ttf')]
const render = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Bricolage Grotesque' } }).render().asPng()

const out = (name, buf) => {
  writeFileSync(join(pub, name), buf)
  console.log('wrote public/' + name, `(${(buf.length / 1024).toFixed(1)} KB)`)
}

writeFileSync(join(pub, 'icon.svg'), tileSvg(512).replace(' width="512" height="512"', ''))
console.log('wrote public/icon.svg')

const png192 = render(tileSvg(192), 192)
const png512 = render(tileSvg(512), 512)
out('icon-192.png', png192)
out('icon-512.png', png512)
out('icon-maskable-512.png', render(bleedSvg(512, 0.7), 512))
out('apple-touch-icon.png', render(bleedSvg(180, 0.78), 180))
const png32 = render(tileSvg(32), 32)
out('favicon-32.png', png32)

// favicon.ico that simply wraps the 32 px PNG (supported by every browser that still asks for /favicon.ico).
{
  const header = Buffer.alloc(22)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(1, 4) // one image
  header.writeUInt8(32, 6) // width
  header.writeUInt8(32, 7) // height
  header.writeUInt16LE(1, 10) // colour planes
  header.writeUInt16LE(32, 12) // bits per pixel
  header.writeUInt32LE(png32.length, 14) // image size
  header.writeUInt32LE(22, 18) // image offset
  out('favicon.ico', Buffer.concat([header, png32]))
}

// Social-share card (1200 x 630).
const hero = readFileSync(join(pub, 'images/hero-study.jpg')).toString('base64')
const og = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630" font-family="Bricolage Grotesque" font-weight="600" fill="#1f3d4a">
  ${GRADIENT}
  <rect width="1200" height="630" fill="#fffcfb"/>
  <rect x="16" y="16" width="1168" height="598" rx="44" fill="#fbe6e1"/>
  <image x="560" y="90" width="624" height="466" style="mix-blend-mode:multiply" xlink:href="data:image/jpeg;base64,${hero}"/>
  <g transform="translate(76 76) scale(1.4)"><rect width="48" height="48" rx="13" fill="url(#g)"/>${GLYPH}</g>
  <text x="162" y="124" font-size="44">AnyPage</text>
  <text x="74" y="302" font-size="92" letter-spacing="-2">Any page,</text>
  <text x="74" y="396" font-size="92" letter-spacing="-2">your way.</text>
  <text x="76" y="486" font-size="32">Hear it, read it, tap it, or</text>
  <text x="76" y="528" font-size="32">take it one calm step at a time.</text>
</svg>`
out('og-image.png', render(og, 1200))
