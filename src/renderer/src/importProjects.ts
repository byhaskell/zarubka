import { withImported } from '../../shared/projects'
import type { VaultData } from '../../shared/types'

/** Returns how many files were imported (0 when the dialog was cancelled). */
export async function importTextFilesInto(
  apply: (fn: (data: VaultData) => VaultData) => void
): Promise<number> {
  const { projects, count } = await window.zarubka.importTextFiles()
  if (count > 0) apply((d) => withImported(d, projects))
  return count
}
