import { extname, basename } from 'node:path'

export function textFileToProject(
  fileName: string,
  raw: string
): { name: string; content: string } {
  return {
    name: basename(fileName, extname(fileName)),
    content: raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  }
}

// old notes on Windows are often saved in cp1251; invalid UTF-8 means it is not UTF-8
export function decodeText(raw: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(raw)
  } catch {
    return new TextDecoder('windows-1251').decode(raw)
  }
}
