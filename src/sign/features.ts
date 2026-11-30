/**
 * Landmark → model input, matching the upstream training pipeline exactly:
 *  1. mirror x for "Left" (MediaPipe labels assume a mirrored selfie image; the training data is right-handed),
 *  2. subtract the wrist, 3. divide by the largest wrist→landmark distance.
 * Ported from prabhnoorsinngh/sign-language-translator (web-app/js/classifier.js).
 */
export interface Lm {
  x: number
  y: number
  z: number
}

export function flatten(landmarks: Lm[]): Float32Array {
  const out = new Float32Array(63)
  for (let i = 0; i < 21; i++) {
    out[i * 3] = landmarks[i].x
    out[i * 3 + 1] = landmarks[i].y
    out[i * 3 + 2] = landmarks[i].z
  }
  return out
}

export function mirrorX(raw: Float32Array): Float32Array {
  const out = new Float32Array(raw)
  for (let i = 0; i < 21; i++) out[i * 3] = 1 - raw[i * 3]
  return out
}

export function normalize(raw: Float32Array): Float32Array {
  const rel = new Float32Array(63)
  let maxDist = 0
  for (let i = 0; i < 21; i++) {
    const rx = raw[i * 3] - raw[0]
    const ry = raw[i * 3 + 1] - raw[1]
    const rz = raw[i * 3 + 2] - raw[2]
    rel[i * 3] = rx
    rel[i * 3 + 1] = ry
    rel[i * 3 + 2] = rz
    maxDist = Math.max(maxDist, Math.hypot(rx, ry, rz))
  }
  const s = maxDist > 1e-6 ? maxDist : 1
  for (let i = 0; i < 63; i++) rel[i] /= s
  return rel
}

/** Full preprocessing for one detected hand. `handedness` is MediaPipe's label ("Left" | "Right"). */
export function prepareFeatures(landmarks: Lm[], handedness: string | undefined): Float32Array {
  const flat = flatten(landmarks)
  return normalize(handedness === 'Left' ? mirrorX(flat) : flat)
}
