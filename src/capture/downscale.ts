/** Shrink a photo (Blob/File/canvas/video source) to a JPEG <= maxSide px; returns base64 (no data: prefix) + thumbnail. */
export interface Downscaled {
  base64: string
  thumb: string
}

type Drawable = CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number }

function sourceSize(el: Drawable): { w: number; h: number } {
  const w = el.videoWidth || el.naturalWidth || Number(el.width) || 1
  const h = el.videoHeight || el.naturalHeight || Number(el.height) || 1
  return { w, h }
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not decode image.'))
    }
    img.src = url
  })
}

async function resolveDrawable(src: Blob | HTMLVideoElement | HTMLCanvasElement | ImageBitmap): Promise<{
  drawable: Drawable
  close?: () => void
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp =
        src instanceof Blob ? await createImageBitmap(src, { imageOrientation: 'from-image' }) : await createImageBitmap(src as ImageBitmap)
      return { drawable: bmp, close: () => bmp.close() }
    } catch {
      if (src instanceof Blob) {
        try {
          const bmp = await createImageBitmap(src)
          return { drawable: bmp, close: () => bmp.close() }
        } catch {
          /* Fall through to HTMLImageElement decode for older Safari / WebViews */
        }
      }
    }
  }
  if (src instanceof Blob) return { drawable: await loadImage(src) }
  return { drawable: src }
}

function draw(el: Drawable, maxSide: number, quality: number): string {
  const { w, h } = sourceSize(el)
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * scale))
  c.height = Math.max(1, Math.round(h * scale))
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available.')
  ctx.drawImage(el, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', quality)
}

export async function downscale(src: Blob | HTMLVideoElement | HTMLCanvasElement, maxSide = 1600): Promise<Downscaled> {
  const { drawable, close } = await resolveDrawable(src)
  try {
    const full = draw(drawable, maxSide, 0.85)
    const thumb = draw(drawable, 240, 0.6)
    return { base64: full.split(',')[1], thumb }
  } finally {
    close?.()
  }
}
