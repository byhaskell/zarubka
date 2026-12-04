import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from 'electron'

/** True for `page` of the app as loaded from disk (or, in development, from the dev server). */
export function isAppUrl(url: string, page = 'index.html'): boolean {
  const devUrl = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  if (devUrl) return URL.canParse(url) && new URL(url).origin === new URL(devUrl).origin
  if (!url.startsWith('file://')) return false
  try {
    // compared as a path so URL encoding differences don't matter
    return fileURLToPath(url) === join(__dirname, '../renderer', page)
  } catch {
    // on Windows a file URL without a drive letter (file:///etc/x) throws
    return false
  }
}
