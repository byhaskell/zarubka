import { projectLabel } from './projects'
import type { Project } from './types'

export const LINK = /\[\[([^[\]\n]+)\]\]/g

/** `from`/`to` cover the brackets; `name` is what is inside, trimmed. */
export type Link = { from: number; to: number; name: string }

export function linksIn(text: string): Link[] {
  return [...text.matchAll(LINK)].flatMap((m) => {
    const name = m[1].trim()
    return name ? [{ from: m.index, to: m.index + m[0].length, name }] : []
  })
}

/** By the full label (`Parent › Child`) first, then by the project's own name; case does not matter. */
export function findLinkedProject(projects: Project[], name: string): Project | undefined {
  const wanted = name.trim().toLowerCase()
  return (
    projects.find((p) => projectLabel(p, projects).toLowerCase() === wanted) ??
    projects.find((p) => p.name.toLowerCase() === wanted)
  )
}

/** Renames a project and rewrites every link to it or to its subprojects, so none of them breaks. */
export function renameWithLinks(
  projects: Project[],
  id: string,
  name: string,
  now: string
): Project[] {
  const after = projects.map((p) => (p.id === id ? { ...p, name, updatedAt: now } : p))
  return after.map((project) => {
    const content = project.content.replace(LINK, (whole, inner: string) => {
      const target = findLinkedProject(projects, inner)
      if (!target) return whole
      const renamed = after.find((p) => p.id === target.id) as Project
      // keep the form the link was written in: the full label or the short name
      const full = projectLabel(target, projects).toLowerCase() === inner.trim().toLowerCase()
      const next = full ? projectLabel(renamed, after) : renamed.name
      const old = full ? projectLabel(target, projects) : target.name
      return next === old ? whole : `[[${next}]]`
    })
    return content === project.content ? project : { ...project, content }
  })
}
