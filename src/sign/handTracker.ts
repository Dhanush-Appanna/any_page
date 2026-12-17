import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { withBase } from '../site/base'

/** Google's official float16 hand landmark model. Loaded at runtime and cached by the service worker. */
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const WASM_BASE = withBase('/mediapipe/wasm')

export interface Connection {
  start: number
  end: number
}

interface Tracker {
  landmarker: HandLandmarker
  connections: Connection[]
}

let loading: Promise<Tracker> | null = null

/** Lazy-load MediaPipe (kept out of the main bundle). Tries the GPU first, then falls back to CPU. */
export function loadHandTracker(): Promise<Tracker> {
  loading ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE)
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })
    let landmarker: HandLandmarker
    try {
      landmarker = await make('GPU')
    } catch {
      landmarker = await make('CPU')
    }
    return { landmarker, connections: HandLandmarker.HAND_CONNECTIONS as Connection[] }
  })()
  loading.catch(() => (loading = null))
  return loading
}
