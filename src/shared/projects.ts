import { stripTagBlocks, uniqueName } from './tags'
import type { Project, ProjectText, VaultData } from './types'

const parentOf = (project: Project, projects: Project[]): Project | undefined =>
  project.parentId ? projects.find((p) => p.id === project.parentId) : undefined

export function projectLabel(project: Project, projects: Project[]): string {
  const parent = parentOf(project, projects)
  return parent ? `${parent.name} › ${project.name}` : project.name
}

export function isSubproject(project: Project, projects: Project[]): boolean {
  return Boolean(parentOf(project, projects))
}

export function childrenOf(projects: Project[], id: string): Project[] {
  return projects.filter((p) => p.parentId === id)
}

/** Top-level projects in their order, each followed by its subprojects; orphans count as top-level. */
export function orderedProjects(projects: Project[]): Project[] {
  const roots = projects.filter((p) => !parentOf(p, projects))
  return roots.flatMap((root) => [root, ...childrenOf(projects, root.id)])
}

export function withoutProject(projects: Project[], id: string): Project[] {
  return projects.filter((p) => p.id !== id && p.parentId !== id)
}

export function projectBundle(projects: Project[], rootId: string): Project[] {
  const root = projects.filter((p) => p.id === rootId)
  return [...root, ...childrenOf(projects, rootId)]
}

export function bundleMarkdown(bundle: Project[], excludedTags: string[]): string {
  const [root, ...children] = bundle
  const strip = (p: Project): string => stripTagBlocks(p.content, excludedTags)
  return strip(root) + children.map((c) => `\n\n## ${c.name}\n\n${strip(c)}`).join('')
}

export function withImported(data: VaultData, imported: ProjectText[]): VaultData {
  const names = data.projects.map((p) => p.name)
  const now = new Date().toISOString()
  // only a parent that is itself top-level in the file: subprojects stay one level deep
  const topLevel = new Set(imported.filter((p) => !p.parentId).map((p) => p.id))
  const newIds = new Map<string, string>()
  const added: Project[] = imported.map(({ id, name, parentId, content }) => {
    // a subproject whose parent comes in the same file lives under a new parent: no clash
    const underNewParent = Boolean(parentId && topLevel.has(parentId))
    const finalName = underNewParent ? name : uniqueName(name, names)
    if (!underNewParent) names.push(finalName)
    const project: Project = {
      id: crypto.randomUUID(),
      name: finalName,
      content,
      createdAt: now,
      updatedAt: now
    }
    if (id) newIds.set(id, project.id)
    return project
  })
  imported.forEach(({ parentId }, i) => {
    const parent = parentId && topLevel.has(parentId) && newIds.get(parentId)
    if (parent) added[i].parentId = parent
  })
  return { ...data, projects: [...data.projects, ...added] }
}
