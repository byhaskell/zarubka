import { stripTagBlocks, uniqueName } from './tags'
import type { Attachments, Project, ProjectText, TrashEntry, VaultData } from './types'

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

const pinnedFirst = (projects: Project[]): Project[] => [
  ...projects.filter((p) => p.pinned),
  ...projects.filter((p) => !p.pinned)
]

/** Top-level projects, pinned first, each followed by its subprojects; orphans count as top-level. */
export function orderedProjects(projects: Project[]): Project[] {
  const roots = pinnedFirst(projects.filter((p) => !parentOf(p, projects)))
  return roots.flatMap((root) => [root, ...pinnedFirst(childrenOf(projects, root.id))])
}

export function withoutTemplates(projects: Project[]): Project[] {
  return projects.filter((p) => !p.template)
}

/** Adds `text` as a new last line of the project, as quick capture does. */
export function withLine(data: VaultData, id: string, text: string, now: string): VaultData {
  const append = (content: string): string =>
    content === '' || content.endsWith('\n') ? content + text : `${content}\n${text}`
  return {
    ...data,
    projects: data.projects.map((p) =>
      p.id === id ? { ...p, content: append(p.content), updatedAt: now } : p
    )
  }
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

/** Images already in the vault win: the same id means the same bytes. */
export function withImported(
  data: VaultData,
  imported: ProjectText[],
  attachments: Attachments = {},
  word = 'імпорт'
): VaultData {
  const names = data.projects.map((p) => p.name)
  const now = new Date().toISOString()
  // only a parent that is itself top-level in the file: subprojects stay one level deep
  const topLevel = new Set(imported.filter((p) => !p.parentId).map((p) => p.id))
  const newIds = new Map<string, string>()
  const added: Project[] = imported.map(({ id, name, parentId, content }) => {
    // a subproject whose parent comes in the same file lives under a new parent: no clash
    const underNewParent = Boolean(parentId && topLevel.has(parentId))
    const finalName = underNewParent ? name : uniqueName(name, names, word)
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
  return {
    ...data,
    projects: [...data.projects, ...added],
    attachments: { ...attachments, ...data.attachments }
  }
}

export function moveToTrash(data: VaultData, id: string, now: string): VaultData {
  const removed = projectBundle(data.projects, id)
  return {
    ...data,
    projects: withoutProject(data.projects, id),
    trash: [...(data.trash ?? []), ...removed.map((project) => ({ project, deletedAt: now }))]
  }
}

const inBundle = (entry: TrashEntry, id: string): boolean =>
  entry.project.id === id || entry.project.parentId === id

export function restoreFromTrash(data: VaultData, id: string): VaultData {
  const trash = data.trash ?? []
  const restored = trash.filter((e) => inBundle(e, id)).map((e) => e.project)
  const projects = [...data.projects, ...restored]
  return {
    ...data,
    // the parent may be gone or may itself have become a subproject meanwhile
    projects: projects.map((p) => {
      const parent = p.parentId && projects.find((q) => q.id === p.parentId)
      return p.parentId && (!parent || parent.parentId) ? { ...p, parentId: undefined } : p
    }),
    trash: trash.filter((e) => !inBundle(e, id))
  }
}

export function deleteFromTrash(data: VaultData, id: string): VaultData {
  return { ...data, trash: (data.trash ?? []).filter((e) => !inBundle(e, id)) }
}

export function purgeTrash(data: VaultData, now: Date, days = 30): VaultData {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000
  return { ...data, trash: (data.trash ?? []).filter((e) => Date.parse(e.deletedAt) >= cutoff) }
}

/** `targetId` null = move to the top level. Keeps subprojects one level deep. */
export function canMove(projects: Project[], id: string, targetId: string | null): boolean {
  const project = projects.find((p) => p.id === id)
  if (!project || project.template) return false
  if (targetId === null) return true
  const target = projects.find((p) => p.id === targetId)
  if (!target || target.template || targetId === id || isSubproject(target, projects)) return false
  return childrenOf(projects, id).length === 0
}

export function moveProject(data: VaultData, id: string, targetId: string | null): VaultData {
  if (!canMove(data.projects, id, targetId)) return data
  return {
    ...data,
    projects: data.projects.map((p) =>
      p.id === id
        ? { ...p, parentId: targetId ?? undefined, updatedAt: new Date().toISOString() }
        : p
    )
  }
}
