import { useEffect, useRef, useState } from 'react'
import { loadSignModel } from './mlp'
import { loadHandTracker } from './handTracker'
import { prepareFeatures } from './features'
import { SignStabilizer, signTuning } from './stabilizer'
import { usePrefs } from '../shared/prefs'

export interface SignerOptions {
  /** Called once each time a sign is held long enough. */
  onCommit: (label: string) => void
  /** Only consider these labels (e.g. ['A','B','C','D'] for the quiz). Greatly reduces mistakes. */
  restrictTo?: string[]
  hold?: number
  minConfidence?: number
}

export interface SignerView {
  status: 'starting' | 'ready' | 'error'
  error: string
  handSeen: boolean
  label: string | null
  progress: number
}

const FRAME_MS = 110 // ~9 predictions per second; plenty for deliberate signs and gentle on phones

/** Camera + hand tracking + sign model + hold logic, wired to a <video> and an overlay <canvas>. */
export function useSigner(opts: SignerOptions) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState<SignerView>({ status: 'starting', error: '', handSeen: false, label: null, progress: 0 })
  const optsRef = useRef(opts)
  optsRef.current = opts
  const restrictKey = (opts.restrictTo ?? []).join(',')
  const signSpeed = usePrefs((s) => s.signSpeed)
  const signSensitivity = usePrefs((s) => s.signSensitivity)
  const tuning = signTuning(signSpeed, signSensitivity, restrictKey.length > 0)
  const hold = opts.hold ?? tuning.hold
  const minConfidence = opts.minConfidence ?? tuning.minConfidence

  useEffect(() => {
    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    const stabilizer = new SignStabilizer({ hold, minConfidence })

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access.')
        const [model, tracker] = await Promise.all([loadSignModel(), loadHandTracker()])
        if (cancelled) return
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
        if (cancelled) {
          // Closed while the camera was starting: the clean-up below ran too early to know about it, so switch it off here.
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        setView((v) => ({ ...v, status: 'ready', error: '' }))

        const allowed = optsRef.current.restrictTo?.length
          ? new Set(optsRef.current.restrictTo.map((l) => model.labels.indexOf(l)).filter((i) => i >= 0))
          : null
        let last = 0
        let lastVideoTime = -1

        const loop = (now: number) => {
          if (cancelled) return
          raf = requestAnimationFrame(loop)
          if (now - last < FRAME_MS || video.readyState < 2 || video.currentTime === lastVideoTime) return
          last = now
          lastVideoTime = video.currentTime

          const result = tracker.landmarker.detectForVideo(video, now)
          const canvas = canvasRef.current
          const ctx = canvas?.getContext('2d')
          if (canvas && ctx) {
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            ctx.clearRect(0, 0, canvas.width, canvas.height)
          }

          const lm = result.landmarks[0]
          if (!lm) {
            const s = stabilizer.push(null)
            setView((v) => (v.handSeen || v.label ? { ...v, handSeen: false, label: null, progress: s.progress } : v))
            return
          }

          if (ctx && canvas) drawHand(ctx, lm, tracker.connections, canvas.width, canvas.height)

          const handedness = result.handedness[0]?.[0]?.categoryName
          const probs = model.mlp.forward(prepareFeatures(lm, handedness))
          let best = -1
          for (let i = 0; i < probs.length; i++) {
            if (allowed && !allowed.has(i)) continue
            if (best < 0 || probs[i] > probs[best]) best = i
          }
          const state = stabilizer.push(best >= 0 ? { label: model.labels[best], confidence: probs[best] } : null)
          if (state.committed) optsRef.current.onCommit(state.committed)
          setView({ status: 'ready', error: '', handSeen: true, label: state.label, progress: state.progress })
        }
        raf = requestAnimationFrame(loop)
      } catch (e) {
        if (cancelled) return
        const name = (e as { name?: string })?.name
        const message =
          name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow the camera and try again.'
            : name === 'NotFoundError'
              ? 'No camera was found.'
              : 'The hand model could not be loaded. Check your internet connection, then close this and open it again.'
        console.warn('Sign recognition did not start:', e)
        setView({ status: 'error', error: message, handSeen: false, label: null, progress: 0 })
      }
    }
    void start()

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // restrictKey covers changes to the allowed label set; other options are read through optsRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restrictKey, hold, minConfidence])

  return { videoRef, canvasRef, view }
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  lm: { x: number; y: number }[],
  connections: { start: number; end: number }[],
  w: number,
  h: number,
) {
  ctx.lineWidth = Math.max(3, w / 160)
  ctx.strokeStyle = '#00e5ff'
  ctx.beginPath()
  for (const c of connections) {
    ctx.moveTo(lm[c.start].x * w, lm[c.start].y * h)
    ctx.lineTo(lm[c.end].x * w, lm[c.end].y * h)
  }
  ctx.stroke()
  ctx.fillStyle = '#ff3b80'
  for (const p of lm) {
    ctx.beginPath()
    ctx.arc(p.x * w, p.y * h, Math.max(4, w / 130), 0, Math.PI * 2)
    ctx.fill()
  }
}
