import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildMlp } from '../src/sign/mlp'
import { flatten, mirrorX, normalize, prepareFeatures, type Lm } from '../src/sign/features'
import { applySign, SignStabilizer } from '../src/sign/stabilizer'
import reference from './fixtures/mlp-reference.json'

const manifest = JSON.parse(readFileSync('public/sign/model/model.json', 'utf8'))
const labels: string[] = JSON.parse(readFileSync('public/sign/model/labels.json', 'utf8'))
const bin = readFileSync('public/sign/model/group1-shard1of1.bin')
const buffer = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)
const group = manifest.weightsManifest[0]

describe('sign model (dependency-free port of the upstream TF.js model)', () => {
  const mlp = buildMlp(group.weights, buffer)

  it('has the expected shape and labels', () => {
    expect(mlp.inputSize).toBe(63)
    expect(mlp.outputSize).toBe(28)
    expect(labels).toHaveLength(28)
    expect(labels.slice(0, 3)).toEqual(['A', 'B', 'C'])
    expect(labels.slice(-2)).toEqual(['del', 'space'])
  })

  it('matches the outputs TensorFlow.js produced for the same inputs', () => {
    for (const c of reference) {
      const out = mlp.forward(c.input)
      expect(out).toHaveLength(28)
      out.forEach((v, i) => expect(Math.abs(v - c.output[i])).toBeLessThan(1e-5))
    }
  })

  it('outputs a probability distribution', () => {
    const out = mlp.forward(reference[0].input)
    expect([...out].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5)
  })

  it('rejects a weight file that does not fit the description', () => {
    expect(() => buildMlp(group.weights, buffer.slice(0, 100))).toThrow()
  })
})

function hand(): Lm[] {
  // 21 points on a rough hand shape: wrist at (0.5, 0.8)
  return Array.from({ length: 21 }, (_, i) => ({ x: 0.5 + (i % 5) * 0.02, y: 0.8 - i * 0.02, z: i * 0.001 }))
}

describe('landmark preprocessing', () => {
  it('flattens 21 landmarks to 63 numbers in x,y,z order', () => {
    const f = flatten(hand())
    expect(f).toHaveLength(63)
    expect(f[3]).toBeCloseTo(0.52)
  })
  it('mirrors x as 1 - x and leaves y,z alone', () => {
    const f = flatten(hand())
    const m = mirrorX(f)
    expect(m[3]).toBeCloseTo(1 - f[3])
    expect(m[4]).toBe(f[4])
    expect(m[5]).toBe(f[5])
  })
  it('normalizes to wrist-relative, unit max distance', () => {
    const n = normalize(flatten(hand()))
    expect([n[0], n[1], n[2]]).toEqual([0, 0, 0])
    let max = 0
    for (let i = 0; i < 21; i++) max = Math.max(max, Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]))
    expect(max).toBeCloseTo(1, 5)
  })
  it('is position- and scale-invariant', () => {
    const a = prepareFeatures(hand(), 'Right')
    const moved = hand().map((p) => ({ x: p.x * 0.5 + 0.1, y: p.y * 0.5 + 0.2, z: p.z * 0.5 }))
    const b = prepareFeatures(moved, 'Right')
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5))
  })
  it('treats a "Left" label as mirrored input', () => {
    const left = prepareFeatures(hand(), 'Left')
    const mirroredRight = normalize(mirrorX(flatten(hand())))
    left.forEach((v, i) => expect(v).toBeCloseTo(mirroredRight[i], 6))
  })
})

describe('hold-to-commit', () => {
  const p = (label: string, confidence = 0.9) => ({ label, confidence })

  it('commits a sign only after it is held for enough frames', () => {
    const s = new SignStabilizer({ hold: 4 })
    const states = Array.from({ length: 5 }, () => s.push(p('A')))
    expect(states.map((x) => x.committed)).toEqual([null, null, null, 'A', null])
    expect(states[0].progress).toBeCloseTo(0.25)
    expect(states[4].progress).toBe(1)
  })
  it('does not repeat while held, but repeats after the hand drops', () => {
    const s = new SignStabilizer({ hold: 2 })
    const first = [s.push(p('B')), s.push(p('B'))].map((x) => x.committed)
    expect(first).toEqual([null, 'B'])
    expect(s.push(p('B')).committed).toBeNull()
    s.push(null)
    expect([s.push(p('B')), s.push(p('B'))].map((x) => x.committed)).toEqual([null, 'B'])
  })
  it('ignores low-confidence guesses and restarts when the sign changes', () => {
    const s = new SignStabilizer({ hold: 3, minConfidence: 0.6 })
    s.push(p('C'))
    s.push(p('C'))
    expect(s.push(p('D', 0.3)).label).toBeNull()
    s.push(p('C'))
    s.push(p('C'))
    expect(s.push(p('V')).progress).toBeCloseTo(1 / 3)
  })
})

describe('typing signs', () => {
  it('appends letters, single spaces, and deletes', () => {
    let t = ''
    for (const l of ['H', 'I', 'space', 'space', 'A', 'del']) t = applySign(t, l)
    expect(t).toBe('HI ')
    expect(applySign('', 'space')).toBe('')
    expect(applySign('', 'del')).toBe('')
  })
})
