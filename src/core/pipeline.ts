import { analyzePhoto } from './client'
import { hashBase64, loadPage, savePage, type SavedPage } from './cache'
import { parsePageModel } from './pageModel'
import { downscale } from '../capture/downscale'
import { withBase } from '../site/base'
import demoModel from '../demo/fixtures/foodchain.json'

const DEMO_ID = 'demo-foodchain'
const DEMO_IMAGE = withBase('/demo/foodchain.svg')

/** Turn a photo into a Page Model. Same photo + language is served from the local cache, not the API. */
export async function processPhoto(
  src: Blob | HTMLCanvasElement | HTMLVideoElement,
  lang: string,
): Promise<SavedPage> {
  const { base64, thumb } = await downscale(src)
  const outLang = lang.toLowerCase().startsWith('en') ? undefined : lang
  const id = `${await hashBase64(base64)}|${outLang ?? 'en'}`
  const cached = await loadPage(id)
  if (cached) return { ...cached, model: parsePageModel(cached.model) }
  const model = await analyzePhoto(base64, outLang)
  const saved: SavedPage = { id, savedAt: Date.now(), model, thumb }
  await savePage(saved)
  return saved
}

/** Bundled sample page: works with no network and no API key (also the stage-insurance for demos). */
export function demoPage(): SavedPage {
  return { id: DEMO_ID, savedAt: Date.now(), model: parsePageModel(demoModel), thumb: DEMO_IMAGE }
}
