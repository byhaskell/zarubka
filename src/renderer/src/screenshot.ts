import i18n from './i18n'

export const MAX_INPUT_BYTES = 20 * 1024 * 1024
export const MAX_OUTPUT_BYTES = 4 * 1024 * 1024
// a Retina screenshot of a config stays readable at this width
export const MAX_WIDTH = 2560

export class ImageTooLarge extends Error {
  constructor() {
    // the banner shows this message, so it is made in the language of the moment of the paste
    super(i18n.t('workspace.imageTooLarge'))
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** Re-encodes a pasted image as WebP; the id is the first 16 hex of the SHA-256 of those bytes. */
export async function toAttachment(file: Blob): Promise<{ id: string; base64: string }> {
  if (file.size > MAX_INPUT_BYTES) throw new ImageTooLarge()
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_WIDTH / bitmap.width)
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = new OffscreenCanvas(width, height)
  // a fresh canvas always gives its first 2d context
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 })
  if (webp.size > MAX_OUTPUT_BYTES) throw new ImageTooLarge()
  const bytes = new Uint8Array(await webp.arrayBuffer())
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const id = [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { id, base64: toBase64(bytes) }
}
