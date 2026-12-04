import { blankAttachmentRefs } from './attachments'
import { lineTags, tagBlocks } from './tags'
import type { LineRef, Project } from './types'

export const SECRET_TAG = 'доступи'
export const SECRET_TAG_EN = 'secrets'

export function isSecretTag(tag: string): boolean {
  return tag === SECRET_TAG || tag === SECRET_TAG_EN
}

/** `line` is 0-based; `from`/`to` are columns within that line. */
export type SecretRange = { line: number; from: number; to: number; value: string }

/** In `#доступи` blocks everything after the first ':' is secret; a line without ':' is all secret. */
export function secretRanges(content: string): SecretRange[] {
  const lines = content.split('\n')
  const ranges: SecretRange[] = []
  const seen = new Set<number>()
  for (const block of tagBlocks(content)) {
    if (!isSecretTag(block.tag)) continue
    for (let line = block.startLine + 1; line <= block.endLine; line++) {
      if (seen.has(line)) continue
      seen.add(line)
      const text = lines[line]
      // a line carrying its own #доступи is a heading of the next block, not a secret
      if (lineTags(text).some(isSecretTag)) continue
      // an image is blurred by the editor instead; its reference is never a value to mask or copy
      const visible = blankAttachmentRefs(text)
      const start = visible.indexOf(':') + 1
      const rest = visible.slice(start)
      const trimmed = rest.trim()
      if (!trimmed) continue
      const from = start + rest.length - rest.trimStart().length
      const to = from + trimmed.length
      ranges.push({ line, from, to, value: text.slice(from, to) })
    }
  }
  return ranges
}

export const MASK = '••••••••'

/** Search, tag and task lists show lines too: hide #доступи values there as in the editor. */
export function maskRefs(refs: LineRef[], projects: Project[]): LineRef[] {
  const cache = new Map<string, SecretRange[]>()
  const rangesOf = (id: string): SecretRange[] => {
    let ranges = cache.get(id)
    if (!ranges) {
      ranges = secretRanges(projects.find((p) => p.id === id)?.content ?? '')
      cache.set(id, ranges)
    }
    return ranges
  }
  return refs.map((ref) => {
    const range = rangesOf(ref.projectId).find((r) => r.line === ref.line)
    return range ? { ...ref, text: ref.text.slice(0, range.from) + MASK } : ref
  })
}

/** Lines of a project as the lists show them: with #доступи values cut off. Cached per call. */
function visibleLines(projects: Project[]): (id: string) => string[] {
  const visible = new Map<string, string[]>()
  return (id) => {
    let lines = visible.get(id)
    if (!lines) {
      // refs always come from these projects
      const { content } = projects.find((p) => p.id === id) as Project
      lines = content.split('\n')
      // a hidden value must not decide what is shown, or the list would hint at it
      for (const r of secretRanges(content)) lines[r.line] = lines[r.line].slice(0, r.from)
      visible.set(id, lines)
    }
    return lines
  }
}

/** Refs whose project name and visible text (the whole block for a tag) hold every word of the query. */
export function filterRefs(refs: LineRef[], projects: Project[], query: string): LineRef[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return refs
  const linesOf = visibleLines(projects)
  return refs.filter((ref) => {
    const block = linesOf(ref.projectId).slice(ref.line, ref.line + (ref.blockLines ?? 1))
    const text = [ref.projectName, ...block].join('\n').toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** Search results whose match is in the visible part of the line, not in a hidden value. */
export function searchVisible(refs: LineRef[], projects: Project[], query: string): LineRef[] {
  const needle = query.trim().toLowerCase()
  const linesOf = visibleLines(projects)
  return refs.filter((ref) => linesOf(ref.projectId)[ref.line].toLowerCase().includes(needle))
}
