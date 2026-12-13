import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { LINK } from '../shared/links'
import type { ProjectText } from '../shared/types'

const TEXT_FILE = /\.(md|markdown|txt)$/i

/** Paths (as segments) of the text files under `dir`; hidden entries like .obsidian are skipped. */
export async function notesInFolder(dir: string, max: number): Promise<string[][]> {
  const found: string[][] = []
  const walk = async (parts: string[]): Promise<void> => {
    const entries = await readdir(join(dir, ...parts), { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      // one more than allowed is enough to refuse, without walking a whole disk
      if (found.length > max) return
      if (entry.name.startsWith('.')) continue
      if (entry.isDirectory()) await walk([...parts, entry.name])
      else if (entry.isFile() && TEXT_FILE.test(entry.name)) found.push([...parts, entry.name])
    }
  }
  await walk([])
  return found
}

/** Root files become projects, each top folder a project with its files as subprojects. */
export function folderToProjects(files: { parts: string[]; content: string }[]): ProjectText[] {
  const projects: ProjectText[] = []
  // Obsidian links a note by its file name alone
  const labels = new Map<string, string>()
  for (const { parts, content } of files) {
    const [top, ...rest] = parts
    const name = (parts.at(-1) as string).replace(TEXT_FILE, '')
    const key = name.toLowerCase()
    if (rest.length === 0) {
      projects.push({ name, content })
      if (!labels.has(key)) labels.set(key, name)
      continue
    }
    const parentId = `folder:${top}`
    if (!projects.some((p) => p.id === parentId))
      projects.push({ id: parentId, name: top, content: '' })
    const child = [...rest.slice(0, -1), name].join(' › ')
    projects.push({ name: child, parentId, content })
    if (!labels.has(key)) labels.set(key, `${top} › ${child}`)
  }
  return projects.map((p) => ({
    ...p,
    content: p.content.replace(LINK, (whole, inner: string) => {
      const target = inner.split(/[#|]/)[0].trim().split('/').pop() as string
      const name = target.replace(TEXT_FILE, '')
      // [[#Heading]] points inside the same note: nothing to resolve
      if (!name) return whole
      return `[[${labels.get(name.toLowerCase()) ?? name}]]`
    })
  }))
}
