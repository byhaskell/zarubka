import { projectLabel } from './projects'
import { type LineRef, MAX_TAG_CHARS, type Project, type TagBlock, type TagStyle } from './types'

// '#' preceded by a letter, digit, '/', '&' etc. is a url anchor, entity or word, not a tag
const NOT_BEFORE_TAG = '(?<![\\p{L}\\p{N}_&/#-])'
// a longer run is not a tag at all, so no tag style can outgrow what main accepts
export const TAG_RE = new RegExp(
  `${NOT_BEFORE_TAG}#(\\p{L}[\\p{L}\\p{N}_-]{0,${MAX_TAG_CHARS - 1}})(?![\\p{L}\\p{N}_-])`,
  'gu'
)
const TASK_RE = /^\s*(?:[-*]\s+)?\[( |x|X)\]\s/

const isBlank = (line: string): boolean => line.trim() === ''

export function lineTags(line: string): string[] {
  const tags = [...line.matchAll(TAG_RE)].map((m) => m[1].toLowerCase())
  return [...new Set(tags)]
}

/** The nearest other line in that direction with a tag (or with this tag), wrapping around. */
export function nextTagLine(
  lines: string[],
  from: number,
  step: 1 | -1,
  tag?: string
): number | null {
  for (let i = 1; i < lines.length; i++) {
    const index = (from + step * i + lines.length) % lines.length
    const tags = lineTags(lines[index])
    if (tag ? tags.includes(tag) : tags.length > 0) return index
  }
  return null
}

export function taskState(line: string): 'open' | 'done' | null {
  const m = TASK_RE.exec(line)
  if (!m) return null
  return m[1] === ' ' ? 'open' : 'done'
}

export function tagBlocks(content: string): TagBlock[] {
  const lines = content.split('\n')
  const blocks: TagBlock[] = []
  lines.forEach((line, startLine) => {
    const tags = lineTags(line)
    if (tags.length === 0) return
    let endLine = startLine
    while (endLine + 1 < lines.length && !isBlank(lines[endLine + 1])) endLine++
    for (const tag of tags) blocks.push({ tag, startLine, endLine })
  })
  return blocks
}

// projects are immutable snapshots: only an edited project gets a new object and is re-parsed
const blocksCache = new WeakMap<Project, TagBlock[]>()

export function tagBlocksOf(project: Project): TagBlock[] {
  let blocks = blocksCache.get(project)
  if (!blocks) {
    blocks = tagBlocks(project.content)
    blocksCache.set(project, blocks)
  }
  return blocks
}

function ref(project: Project, projects: Project[], line: number, text: string): LineRef {
  return { projectId: project.id, projectName: projectLabel(project, projects), line, text }
}

export function findTagBlocks(projects: Project[], tag: string): LineRef[] {
  const wanted = tag.toLowerCase()
  return projects.flatMap((project) => {
    const lines = project.content.split('\n')
    return tagBlocksOf(project)
      .filter((b) => b.tag === wanted)
      .map((b) => ({
        ...ref(project, projects, b.startLine, lines[b.startLine]),
        blockLines: b.endLine - b.startLine + 1
      }))
  })
}

function findLines(projects: Project[], match: (line: string) => boolean): LineRef[] {
  return projects.flatMap((project) =>
    project.content
      .split('\n')
      .flatMap((text, line) => (match(text) ? [ref(project, projects, line, text)] : []))
  )
}

export function findTasks(projects: Project[], done: boolean): LineRef[] {
  const wanted = done ? 'done' : 'open'
  return findLines(projects, (line) => taskState(line) === wanted)
}

export function searchProjects(projects: Project[], query: string): LineRef[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return findLines(projects, (line) => line.toLowerCase().includes(q))
}

export function tagCounts(
  projects: Project[],
  styles: TagStyle[]
): { tag: string; count: number }[] {
  const counts = new Map<string, number>(styles.map((s) => [s.name.toLowerCase(), 0]))
  for (const project of projects)
    for (const b of tagBlocksOf(project)) counts.set(b.tag, (counts.get(b.tag) ?? 0) + 1)
  return [...counts].map(([tag, count]) => ({ tag, count }))
}

export function openTaskCount(projects: Project[]): number {
  return findTasks(projects, false).length
}

export function toggleTask(line: string): string {
  const state = taskState(line)
  if (!state) return line
  return line.replace(/\[( |x|X)\]/, state === 'open' ? '[x]' : '[ ]')
}

export function addTaskMarker(line: string): string {
  if (taskState(line)) return line
  const indent = line.slice(0, line.length - line.trimStart().length)
  return `${indent}- [ ] ${line.slice(indent.length)}`
}

export function removeTaskMarker(line: string): string {
  return line.replace(/^(\s*)(?:[-*]\s+)?\[[ xX]\]\s/, '$1')
}

export function toggleTagOnLine(line: string, tag: string): string {
  const token = new RegExp(`(\\s?)${NOT_BEFORE_TAG}#${tag}(?![\\p{L}\\p{N}_-])`, 'iu').exec(line)
  if (!token) {
    const text = line.trimEnd()
    return text ? `${text} #${tag}` : `#${tag}`
  }
  const after = line.slice(token.index + token[0].length)
  if (token.index === 0 && !token[1]) return after.replace(/^\s/, '')
  return line.slice(0, token.index) + after
}

export function stripTagBlocks(content: string, tags: string[]): string {
  const wanted = new Set(tags.map((t) => t.toLowerCase()))
  const removed = new Set<number>()
  for (const b of tagBlocks(content))
    if (wanted.has(b.tag)) for (let i = b.startLine; i <= b.endLine; i++) removed.add(i)
  return content
    .split('\n')
    .filter((_, i) => !removed.has(i))
    .join('\n')
}

/** `word` marks the copy, in the interface language. */
export function uniqueName(name: string, existing: string[], word = 'імпорт'): string {
  const taken = new Set(existing)
  if (!taken.has(name)) return name
  let candidate = `${name} (${word})`
  for (let n = 2; taken.has(candidate); n++) candidate = `${name} (${word} ${n})`
  return candidate
}
