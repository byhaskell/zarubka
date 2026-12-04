import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  ImageTooLarge,
  MAX_INPUT_BYTES,
  MAX_OUTPUT_BYTES,
  toAttachment
} from '../../src/renderer/src/screenshot'

let source = { width: 0, height: 0 }
let output = new Uint8Array()
let canvas = { width: 0, height: 0 }
let encodeOptions: unknown
const close = vi.fn()

beforeEach(() => {
  close.mockClear()
  output = new Uint8Array([1, 2, 3, 250])
  vi.stubGlobal('createImageBitmap', async () => ({ ...source, close }))
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(width: number, height: number) {
        canvas = { width, height }
      }
      getContext = () => ({ drawImage: () => {} })
      convertToBlob = async (options: unknown) => {
        encodeOptions = options
        return new Blob([output])
      }
    }
  )
})

afterEach(() => vi.unstubAllGlobals())

const png = (bytes = 10): Blob => new Blob([new Uint8Array(bytes)], { type: 'image/png' })

test('a wide screenshot is scaled to 2560 px and encoded as WebP 0.9', async () => {
  source = { width: 5120, height: 2880 }
  await toAttachment(png())
  expect(canvas).toEqual({ width: 2560, height: 1440 })
  expect(encodeOptions).toEqual({ type: 'image/webp', quality: 0.9 })
  expect(close).toHaveBeenCalled()
})

test('a narrow one keeps its size', async () => {
  source = { width: 800, height: 600 }
  await toAttachment(png())
  expect(canvas).toEqual({ width: 800, height: 600 })
})

test('the id is the first 16 hex of SHA-256 of the WebP bytes', async () => {
  source = { width: 10, height: 10 }
  const { id, base64 } = await toAttachment(png())
  expect(id).toBe(createHash('sha256').update(output).digest('hex').slice(0, 16))
  expect(base64).toBe(Buffer.from(output).toString('base64'))
})

test('input over 20 MB and output over 4 MB are rejected with ImageTooLarge', async () => {
  source = { width: 10, height: 10 }
  await expect(toAttachment(png(MAX_INPUT_BYTES + 1))).rejects.toThrow(ImageTooLarge)
  output = new Uint8Array(MAX_OUTPUT_BYTES + 1)
  await expect(toAttachment(png())).rejects.toThrow('Картинка завелика')
})
