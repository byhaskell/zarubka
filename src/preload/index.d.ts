import type { CaptureApi, ZarubkaApi } from '../shared/types'

declare global {
  interface Window {
    zarubka: ZarubkaApi
    /** Only in the quick capture window. */
    capture: CaptureApi
  }
}
