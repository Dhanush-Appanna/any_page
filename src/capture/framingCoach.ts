/**
 * Framing coach: on-device, no AI. Looks at a small grayscale frame and tells a
 * blind user how to aim the phone so the whole page is in view, close enough, and sharp.
 */
export interface Frame {
  data: Uint8ClampedArray // RGBA
  width: number
  height: number
}

export type Guidance =
  | 'no-page'
  | 'too-far'
  | 'too-close'
  | 'cut-top'
  | 'cut-bottom'
  | 'cut-left'
  | 'cut-right'
  | 'blurry'
  | 'good'

export interface FrameReport {
  guidance: Guidance
  /** 0..1 — how close to a perfect shot (drives the rising-pitch tone). */
  score: number
  paperFraction: number
  sharpness: number
  message: string
}

export const MESSAGES: Record<Guidance, string> = {
  'no-page': "I can't see a page. Point the camera at the paper.",
  'too-far': 'Move the phone closer.',
  'too-close': 'Move the phone back a little.',
  'cut-top': 'The top is cut off. Tilt the phone up.',
  'cut-bottom': 'The bottom is cut off. Tilt the phone down.',
  'cut-left': 'The left side is cut off. Move the phone left.',
  'cut-right': 'The right side is cut off. Move the phone right.',
  blurry: 'Hold steady.',
  good: 'Perfect. Hold still.',
}

function toGray(f: Frame): Float32Array {
  const g = new Float32Array(f.width * f.height)
  for (let i = 0, j = 0; i < g.length; i++, j += 4) {
    g[i] = 0.299 * f.data[j] + 0.587 * f.data[j + 1] + 0.114 * f.data[j + 2]
  }
  return g
}

/** Otsu threshold: separates bright paper from darker surroundings. */
function otsu(g: Float32Array): number {
  const hist = new Array(256).fill(0)
  for (const v of g) hist[Math.max(0, Math.min(255, Math.round(v)))]++
  const total = g.length
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]
  let sumB = 0
  let wB = 0
  let best = 0
  let threshold = 128
  for (let t = 0; t < 256; t++) {
    wB += hist[t]
    if (!wB) continue
    const wF = total - wB
    if (!wF) break
    sumB += t * hist[t]
    const mB = sumB / wB
    const mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) ** 2
    if (between > best) {
      best = between
      threshold = t
    }
  }
  return threshold
}

/** Laplacian variance over a sub-rectangle: high when text edges are crisp, low when blurred. */
function laplacianVariance(g: Float32Array, w: number, x0: number, y0: number, x1: number, y1: number): number {
  let sum = 0
  let sumSq = 0
  let n = 0
  for (let y = Math.max(1, y0); y < y1 - 1; y++) {
    for (let x = Math.max(1, x0); x < x1 - 1; x++) {
      const i = y * w + x
      const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]
      sum += l
      sumSq += l * l
      n++
    }
  }
  if (!n) return 0
  const mean = sum / n
  return sumSq / n - mean * mean
}

const SHARP_MIN = 40 // Laplacian variance inside the page; tune per camera if auto-capture is too eager/shy
const EDGE_COVER = 0.3 // share of an edge strip that must be paper to count as "cut off" (a framed page has ~0, a cut-off one has most of the edge)

export function analyzeFrame(frame: Frame): FrameReport {
  const { width: w, height: h } = frame
  const g = toGray(frame)
  const t = otsu(g)
  let lo = 255
  let hi = 0
  for (const v of g) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  const contrast = hi - lo

  let paper = 0
  const bright = new Uint8Array(g.length)
  for (let i = 0; i < g.length; i++) {
    if (g[i] > t) {
      bright[i] = 1
      paper++
    }
  }
  const paperFraction = paper / g.length

  // Projections: which rows/columns contain a meaningful amount of paper.
  const colBright = new Float32Array(w)
  const rowBright = new Float32Array(h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (bright[y * w + x]) {
        colBright[x]++
        rowBright[y]++
      }
    }
  let px0 = w
  let px1 = 0
  let py0 = h
  let py1 = 0
  for (let x = 0; x < w; x++) if (colBright[x] / h >= 0.15) (px0 = Math.min(px0, x), (px1 = x + 1))
  for (let y = 0; y < h; y++) if (rowBright[y] / w >= 0.15) (py0 = Math.min(py0, y), (py1 = y + 1))
  const insetX = Math.round((px1 - px0) * 0.12)
  const insetY = Math.round((py1 - py0) * 0.12)
  const sharpness = px1 > px0 && py1 > py0 ? laplacianVariance(g, w, px0 + insetX, py0 + insetY, px1 - insetX, py1 - insetY) : 0

  /** Share of positions along an edge strip that touch paper. Text-tolerant: a position counts if 40% of its strip depth is bright. */
  const edgeCover = (side: 'top' | 'bottom' | 'left' | 'right') => {
    const depth = Math.max(2, Math.round((side === 'top' || side === 'bottom' ? h : w) * 0.04))
    const horizontal = side === 'top' || side === 'bottom'
    const len = horizontal ? w : h
    let covered = 0
    for (let k = 0; k < len; k++) {
      let b = 0
      for (let d = 0; d < depth; d++) {
        const x = horizontal ? k : side === 'left' ? d : w - 1 - d
        const y = horizontal ? (side === 'top' ? d : h - 1 - d) : k
        b += bright[y * w + x]
      }
      if (b / depth >= 0.4) covered++
    }
    return covered / len
  }
  const top = edgeCover('top')
  const bottom = edgeCover('bottom')
  const left = edgeCover('left')
  const right = edgeCover('right')

  const make = (guidance: Guidance, score: number): FrameReport => ({
    guidance,
    score,
    paperFraction,
    sharpness,
    message: MESSAGES[guidance],
  })

  if (contrast < 40 || paperFraction < 0.12) return make('no-page', 0)

  const cut = { top: top > EDGE_COVER, bottom: bottom > EDGE_COVER, left: left > EDGE_COVER, right: right > EDGE_COVER }
  const touching = Object.values(cut).filter(Boolean).length
  if (touching >= 3) return make('too-close', 0.2)
  if (cut.top && !cut.bottom) return make('cut-top', 0.4)
  if (cut.bottom && !cut.top) return make('cut-bottom', 0.4)
  if (cut.left && !cut.right) return make('cut-left', 0.4)
  if (cut.right && !cut.left) return make('cut-right', 0.4)
  if (touching === 2) return make('too-close', 0.3)
  if (paperFraction < 0.35) return make('too-far', 0.5)
  if (sharpness < SHARP_MIN) return make('blurry', 0.75)
  return make('good', 1)
}

/** Grab a small RGBA frame from a <video>. Reuses one canvas. */
let scratch: HTMLCanvasElement | null = null
export function sampleVideo(video: HTMLVideoElement, width = 240): Frame | null {
  if (!video.videoWidth) return null
  const height = Math.round((width * video.videoHeight) / video.videoWidth)
  scratch ??= document.createElement('canvas')
  scratch.width = width
  scratch.height = height
  const ctx = scratch.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(video, 0, 0, width, height)
  const { data } = ctx.getImageData(0, 0, width, height)
  return { data, width, height }
}

/**
 * Decides when to auto-capture: N consecutive 'good' frames with the image not shifting
 * (mean-absolute-difference against the previous frame stays low).
 */
const LENIENT_BLURRY_TICKS = 30

export class SteadyDetector {
  private prev: Float32Array | null = null
  private streak = 0
  private blurry = 0
  constructor(private needed = 6, private maxDiff = 6) {}

  push(frame: Frame, report: FrameReport): boolean {
    const g = toGray(frame)
    let diff = Infinity
    if (this.prev && this.prev.length === g.length) {
      diff = 0
      for (let i = 0; i < g.length; i++) diff += Math.abs(g[i] - this.prev[i])
      diff /= g.length
    }
    this.prev = g
    this.blurry = report.guidance === 'blurry' ? this.blurry + 1 : 0
    // A camera that never reports "sharp" must not trap the user: after ~6 s of steady, otherwise-fine blur, accept it.
    const acceptable = report.guidance === 'good' || (report.guidance === 'blurry' && this.blurry > LENIENT_BLURRY_TICKS)
    this.streak = acceptable && diff < this.maxDiff ? this.streak + 1 : 0
    return this.streak >= this.needed
  }

  get progress() {
    return Math.min(1, this.streak / this.needed)
  }

  reset() {
    this.prev = null
    this.streak = 0
    this.blurry = 0
  }
}
