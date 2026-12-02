export type Project = {
  id: string
  name: string
  content: string
  createdAt: string
  updatedAt: string
}

export type TagStyle = { name: string; icon: string; color: string }

export type VaultData = {
  projects: Project[]
  tags: TagStyle[]
  settings: { autoLockMinutes: number }
}

/** `line` is 0-based. */
export type LineRef = {
  projectId: string
  projectName: string
  line: number
  text: string
  blockLines?: number
}

/** Lines are 0-based, `endLine` inclusive. */
export type TagBlock = { tag: string; startLine: number; endLine: number }

export const BUILTIN_TAGS: TagStyle[] = [
  { name: 'доступи', icon: '🔑', color: '#d97706' },
  { name: 'ідея', icon: '💡', color: '#2563eb' }
]

export function emptyVaultData(): VaultData {
  return {
    projects: [],
    tags: BUILTIN_TAGS.map((t) => ({ ...t })),
    settings: { autoLockMinutes: 10 }
  }
}
