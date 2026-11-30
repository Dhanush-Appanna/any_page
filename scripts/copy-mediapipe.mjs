// Copies MediaPipe WASM runtime files next to the app so hand tracking works without a CDN.
import { cpSync, existsSync, mkdirSync } from 'node:fs'

const from = 'node_modules/@mediapipe/tasks-vision/wasm'
const to = 'public/mediapipe/wasm'
if (!existsSync(from)) {
  console.warn('[copy-mediapipe] @mediapipe/tasks-vision is not installed; skipping.')
} else {
  mkdirSync(to, { recursive: true })
  cpSync(from, to, { recursive: true })
  console.log('[copy-mediapipe] wasm files copied to', to)
}
