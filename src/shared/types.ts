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

export type VaultStatus = 'new' | 'locked' | 'unlocked'

export type AppStatus = {
  vault: VaultStatus
  platform: string
  biometricSupported: boolean
  biometricEnabled: boolean
}

export interface ZarubkaApi {
  status(): Promise<AppStatus>
  setup(password: string): Promise<{ data: VaultData; recoveryKey: string }>
  unlockWithPassword(password: string): Promise<VaultData | null>
  unlockWithBiometric(): Promise<VaultData | 'cancelled' | 'stale'>
  setBiometric(enabled: boolean): Promise<void>
  recover(
    recoveryKey: string,
    newPassword: string
  ): Promise<{ data: VaultData; recoveryKey: string } | null>
  save(data: VaultData): Promise<void>
  lock(): Promise<void>
  changePassword(oldPassword: string, newPassword: string): Promise<boolean>
  regenerateRecoveryKey(password: string): Promise<string | null>
  onLockRequest(cb: () => void): void
  copyRecoveryKey(key: string): Promise<void>
  saveRecoveryKeyFile(key: string): Promise<void>
  importTextFiles(): Promise<{ projects: ProjectText[]; count: number }>
  trashImportedFiles(): Promise<void>
  pickEncryptedFile(): Promise<string | null>
  importEncrypted(password: string): Promise<ProjectText[] | null>
  exportMarkdown(name: string, content: string): Promise<boolean>
  exportEncrypted(name: string, projects: ProjectText[], password: string): Promise<boolean>
}

export type ProjectText = { name: string; content: string }
