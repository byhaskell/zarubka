import { findDates } from './dates'
import { findLinkedProject, linksIn } from './links'
import { type Heading, headings } from './outline'
import { projectLabel } from './projects'
import { isSecretTag, secretRanges } from './secrets'
import { TAG_RE, tagBlocks, taskState } from './tags'
import type { LineRef, Project } from './types'

export type Section = Heading & { done: number; total: number }

/** Headings with the tasks between each one and the next heading. */
export function sections(content: string): Section[] {
  const lines = content.split('\n')
  const found = headings(content)
  return found.map((h, i) => {
    const states = lines.slice(h.line + 1, found[i + 1]?.line ?? lines.length).map(taskState)
    return {
      ...h,
      done: states.filter((s) => s === 'done').length,
      total: states.filter(Boolean).length
    }
  })
}

export type SecretBlock = {
  line: number
  title: string
  expires: string | null
  fields: { line: number; key: string; value: string }[]
}

export function secretBlocks(content: string): SecretBlock[] {
  const lines = content.split('\n')
  const ranges = secretRanges(content)
  return tagBlocks(content)
    .filter((b) => isSecretTag(b.tag))
    .map(({ startLine, endLine }) => {
      const head = lines[startLine]
      const dates = findDates(head)
      const title = dates
        .reduceRight((text, d) => text.slice(0, d.from) + text.slice(d.to), head)
        .replace(TAG_RE, '')
        .replace(/\s+/g, ' ')
        .trim()
      const fields = ranges
        .filter((r) => r.line > startLine && r.line <= endLine)
        .map((r) => ({
          line: r.line,
          key: lines[r.line].slice(0, r.from).replace(/[:\s]+$/, ''),
          value: r.value
        }))
      return { line: startLine, title, expires: dates[0]?.iso ?? null, fields }
    })
}

/** Projects this one links to, each once, at the line of its first link. */
export function outgoingLinks(project: Project, projects: Project[]): LineRef[] {
  const seen = new Set<string>()
  return project.content.split('\n').flatMap((text, line) =>
    linksIn(text).flatMap(({ name }) => {
      const target = findLinkedProject(projects, name)
      if (!target || seen.has(target.id)) return []
      seen.add(target.id)
      return [{ projectId: target.id, projectName: projectLabel(target, projects), line, text }]
    })
  )
}

/** Lines of other projects that link to this one. */
export function backlinks(project: Project, projects: Project[]): LineRef[] {
  return projects
    .filter((p) => p.id !== project.id)
    .flatMap((p) =>
      p.content
        .split('\n')
        .flatMap((text, line) =>
          linksIn(text).some(({ name }) => findLinkedProject(projects, name)?.id === project.id)
            ? [{ projectId: p.id, projectName: projectLabel(p, projects), line, text }]
            : []
        )
    )
}
