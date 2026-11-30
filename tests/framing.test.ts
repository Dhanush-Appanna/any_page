import { describe, expect, it } from 'vitest'
import { analyzeFrame, SteadyDetector, type Frame } from '../src/capture/framingCoach'

const W = 160
const H = 120

/** Synthetic camera frame: dark table with a bright paper rectangle covering [x0,x1)x[y0,y1), with fine "text" lines. */
function frame(x0: number, y0: number, x1: number, y1: number, opts: { blur?: boolean } = {}): Frame {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const onPaper = x >= x0 && x < x1 && y >= y0 && y < y1
      let v = onPaper ? 235 : 40
      if (onPaper && !opts.blur && y % 6 < 2 && x % 9 < 6) v = 30 // text-like strokes
      const i = (y * W + x) * 4
      data[i] = data[i + 1] = data[i + 2] = v
      data[i + 3] = 255
    }
  }
  return { data, width: W, height: H }
}

describe('framing coach', () => {
  it('says there is no page for a dark frame', () => {
    expect(analyzeFrame(frame(0, 0, 0, 0)).guidance).toBe('no-page')
  })
  it('asks to move closer when the page is small', () => {
    expect(analyzeFrame(frame(45, 35, 115, 85)).guidance).toBe('too-far')
  })
  it('detects a page cut off at the top and tells you to tilt up', () => {
    const r = analyzeFrame(frame(20, 0, 140, 100))
    expect(r.guidance).toBe('cut-top')
    expect(r.message).toMatch(/tilt the phone up/i)
  })
  it('detects a page cut off at the bottom', () => {
    expect(analyzeFrame(frame(20, 20, 140, 120)).guidance).toBe('cut-bottom')
  })
  it('detects cut off left and right', () => {
    expect(analyzeFrame(frame(0, 15, 120, 105)).guidance).toBe('cut-left')
    expect(analyzeFrame(frame(40, 15, 160, 105)).guidance).toBe('cut-right')
  })
  it('asks to move back when the page fills the frame', () => {
    expect(analyzeFrame(frame(0, 0, 160, 120)).guidance).toBe('too-close')
  })
  it('reports good for a well-framed, sharp page', () => {
    const r = analyzeFrame(frame(20, 12, 140, 108))
    expect(r.guidance).toBe('good')
    expect(r.score).toBe(1)
  })
  it('reports blurry for a featureless page', () => {
    expect(analyzeFrame(frame(20, 12, 140, 108, { blur: true })).guidance).toBe('blurry')
  })
})

describe('steady detector', () => {
  it('fires only after enough consecutive good, unmoving frames', () => {
    const d = new SteadyDetector(4, 6)
    const f = frame(20, 12, 140, 108)
    const r = analyzeFrame(f)
    const results = Array.from({ length: 6 }, () => d.push(f, r))
    // first push has no previous frame, so streak starts on the second
    expect(results).toEqual([false, false, false, false, true, true])
  })
  it('resets when the view moves', () => {
    const d = new SteadyDetector(3, 6)
    const a = frame(20, 12, 140, 108)
    const ra = analyzeFrame(a)
    d.push(a, ra)
    d.push(a, ra)
    const moved = frame(30, 20, 150, 116)
    d.push(moved, analyzeFrame(moved))
    expect(d.progress).toBe(0)
  })
})
