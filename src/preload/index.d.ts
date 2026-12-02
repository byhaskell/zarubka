import type { ZarubkaApi } from '../shared/types'

declare global {
  interface Window {
    zarubka: ZarubkaApi
  }
}
