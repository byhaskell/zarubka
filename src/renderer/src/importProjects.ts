import { uniqueName } from '../../shared/tags'
import type { Project, ProjectText, VaultData } from '../../shared/types'

export function withImported(data: VaultData, imported: ProjectText[]): VaultData {
  const names = data.projects.map((p) => p.name)
  const now = new Date().toISOString()
  const added: Project[] = imported.map(({ name, content }) => {
    const unique = uniqueName(name, names)
    names.push(unique)
    return { id: crypto.randomUUID(), name: unique, content, createdAt: now, updatedAt: now }
  })
  return { ...data, projects: [...data.projects, ...added] }
}

/** Returns how many files were imported (0 when the dialog was cancelled). */
export async function importTextFilesInto(
  apply: (fn: (data: VaultData) => VaultData) => void
): Promise<number> {
  const { projects, count } = await window.zarubka.importTextFiles()
  if (count > 0) apply((d) => withImported(d, projects))
  return count
}
