import { extname, basename } from 'path'

export function textFileToProject(
  fileName: string,
  raw: string
): { name: string; content: string } {
  return {
    name: basename(fileName, extname(fileName)),
    content: raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  }
}
