import { useSigner, type SignerOptions } from './useSigner'

/** Live "sign to me" camera: mirrored preview, hand skeleton, what it sees, and a hold-progress ring. */
export function SignCamera(props: SignerOptions & { hint?: string }) {
  const { hint, ...options } = props
  const { videoRef, canvasRef, view } = useSigner(options)
  const shown = view.label === 'space' ? '␣ space' : view.label === 'del' ? '⌫ delete' : view.label

  return (
    <div className="sign-cam">
      <div className="sign-stage">
        <video ref={videoRef} playsInline muted aria-label="Your camera, showing your hand" />
        <canvas ref={canvasRef} aria-hidden="true" />
        {view.status === 'starting' && (
          <p className="sign-overlay">
            <span className="spinner" aria-hidden="true" /> Starting the camera and loading the hand model…
          </p>
        )}
        {view.status === 'error' && <p className="sign-overlay sign-error">{view.error}</p>}
        {view.status === 'ready' && (
          <div className="sign-guess" role="status" aria-live="polite">
            {view.label ? (
              <>
                <span className="sign-letter">{shown}</span>
                <span className="sign-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round(view.progress * 100)}%` }} />
                </span>
                <span className="sr-only">{view.progress >= 1 ? 'Got it' : 'Keep holding'}</span>
              </>
            ) : (
              <span className="sign-wait">{view.handSeen ? 'Not sure yet, hold steady' : 'Show your hand to the camera'}</span>
            )}
          </div>
        )}
      </div>
      {hint && <p className="muted sign-hint">{hint}</p>}
    </div>
  )
}
