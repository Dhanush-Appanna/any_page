import { withBase } from '../site/base'

/**
 * Tiny dependency-free evaluator for the upstream Keras/TF.js sign model:
 * Dense(63→128, relu) → Dense(128→64, relu) → Dense(64→28, softmax).
 * Reads TF.js weight files directly (float32, row-major [in, out] kernels), so we don't ship TensorFlow.js.
 * Model source: prabhnoorsinngh/sign-language-translator (see THIRD_PARTY_NOTICES.md).
 */
interface WeightSpec {
  name: string
  shape: number[]
  dtype: string
}

interface Dense {
  kernel: Float32Array // [inSize * outSize]
  bias: Float32Array
  inSize: number
  outSize: number
}

export class Mlp {
  constructor(private layers: Dense[]) {}

  get inputSize() {
    return this.layers[0].inSize
  }
  get outputSize() {
    return this.layers[this.layers.length - 1].outSize
  }

  /** Class probabilities for one input vector (softmax on the last layer, relu before it). */
  forward(input: ArrayLike<number>): Float32Array {
    let x: Float32Array = Float32Array.from(input as ArrayLike<number>)
    this.layers.forEach((l, li) => {
      const y = new Float32Array(l.outSize)
      for (let j = 0; j < l.outSize; j++) y[j] = l.bias[j]
      for (let i = 0; i < l.inSize; i++) {
        const xi = x[i]
        if (xi === 0) continue
        const row = i * l.outSize
        for (let j = 0; j < l.outSize; j++) y[j] += xi * l.kernel[row + j]
      }
      if (li < this.layers.length - 1) {
        for (let j = 0; j < y.length; j++) if (y[j] < 0) y[j] = 0
      } else {
        let max = -Infinity
        for (const v of y) if (v > max) max = v
        let sum = 0
        for (let j = 0; j < y.length; j++) {
          y[j] = Math.exp(y[j] - max)
          sum += y[j]
        }
        for (let j = 0; j < y.length; j++) y[j] /= sum
      }
      x = y
    })
    return x
  }
}

/** Build the network from a TF.js `weightsManifest` entry and the concatenated weight bytes. */
export function buildMlp(weights: WeightSpec[], buffer: ArrayBuffer): Mlp {
  let offset = 0
  const tensors = weights.map((w) => {
    if (w.dtype !== 'float32') throw new Error(`Unsupported weight type ${w.dtype}`)
    const n = w.shape.reduce((a, b) => a * b, 1)
    const data = new Float32Array(buffer.slice(offset, offset + n * 4))
    offset += n * 4
    return { spec: w, data }
  })
  if (offset !== buffer.byteLength) throw new Error('Weight file size does not match the model description.')
  if (tensors.length % 2) throw new Error('Expected kernel/bias pairs.')
  const layers: Dense[] = []
  for (let i = 0; i < tensors.length; i += 2) {
    const k = tensors[i]
    const b = tensors[i + 1]
    const [inSize, outSize] = k.spec.shape
    if (k.spec.shape.length !== 2 || b.data.length !== outSize) throw new Error(`Unexpected shape for ${k.spec.name}`)
    layers.push({ kernel: k.data, bias: b.data, inSize, outSize })
  }
  return new Mlp(layers)
}

export interface SignModel {
  mlp: Mlp
  labels: string[]
}

let cached: Promise<SignModel> | null = null

/** Load model.json + weights + labels from `base` (default /sign/model). Cached after first success. */
export function loadSignModel(base = withBase('/sign/model')): Promise<SignModel> {
  cached ??= (async () => {
    const [manifest, labels] = await Promise.all([
      fetch(`${base}/model.json`).then((r) => {
        if (!r.ok) throw new Error('Could not load the sign model.')
        return r.json()
      }),
      fetch(`${base}/labels.json`).then((r) => r.json() as Promise<string[]>),
    ])
    const group = manifest.weightsManifest[0]
    const buf = await fetch(`${base}/${group.paths[0]}`).then((r) => r.arrayBuffer())
    const mlp = buildMlp(group.weights, buf)
    if (mlp.outputSize !== labels.length) throw new Error('Model and labels do not match.')
    return { mlp, labels }
  })()
  cached.catch(() => (cached = null))
  return cached
}
