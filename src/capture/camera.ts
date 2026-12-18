/** Rear-camera access. Falls back to any camera; callers should also offer a file picker. */
export async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not available in this browser.')
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    })
  } catch (e) {
    // Refused: do not ask a second time.
    if ((e as { name?: string })?.name === 'NotAllowedError') throw e
    return await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
  }
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}
