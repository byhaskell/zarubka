import type { Language } from './i18n'

export type Project = {
  id: string
  name: string
  content: string
  createdAt: string
  updatedAt: string
  /** Set on subprojects; points at a top-level project. */
  parentId?: string
  /** A template: kept out of the task, tag and search lists; "+" offers copies of it. */
  template?: boolean
  /** Listed before the others: top-level among projects, a subproject under its parent. */
  pinned?: boolean
}

export type TagStyle = { name: string; icon: string; color: string }

/** Longest project name or tag field main accepts; the inputs stop there too. */
export const MAX_NAME_CHARS = 1000
/** Longest tag in note text: lowercasing may double it (İ → i̇), and its style must still save. */
export const MAX_TAG_CHARS = MAX_NAME_CHARS / 2
/** Longest line the quick capture window may add. */
export const MAX_CAPTURE_CHARS = 100_000
/** How many recently opened projects the vault remembers. */
export const MAX_RECENT = 10

/** Pasted images: WebP bytes in base64, keyed by the first 16 hex of their SHA-256. */
export type Attachments = Record<string, string>

/** A view the app reopens after unlocking; a search is never reopened. */
export type SavedView =
  | { kind: 'project'; id: string }
  | { kind: 'tag'; tag: string }
  | { kind: 'tasks'; done: boolean }
  | { kind: 'settings' }
  | { kind: 'trash' }

/** An earlier text of a project. */
export type Snapshot = { at: string; content: string }

/** A deleted project, kept for 30 days. */
export type TrashEntry = { project: Project; deletedAt: string }

export type VaultData = {
  projects: Project[]
  /** Missing in vaults from before 0.3. */
  trash?: TrashEntry[]
  tags: TagStyle[]
  /** Missing in vaults from before 0.6: no images. */
  attachments?: Attachments
  /** Earlier texts of projects, by project id, oldest first; missing before 0.10. */
  history?: Record<string, Snapshot[]>
  /** Where the user was; missing in vaults from before 0.10. */
  ui?: {
    /** Ids of recently opened projects, the latest first. */
    recent?: string[]
    lastView?: SavedView
    /** Cursor offset in each project, by project id. */
    cursors?: Record<string, number>
    /** The overview beside the note was collapsed. */
    overviewHidden?: boolean
  }
  settings: {
    autoLockMinutes: number
    /** Missing in vaults from before 0.2: treat as on. */
    markdownHighlight?: boolean
    /** Folder for daily encrypted copies of the vault; unset = no backups. */
    backupDir?: string
    /** Hide the window from screen capture and sharing; missing = on. */
    contentProtection?: boolean
  }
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

export const BUILTIN_TAGS: Record<Language, TagStyle[]> = {
  uk: [
    { name: 'доступи', icon: '🔑', color: '#d97706' },
    { name: 'ідея', icon: '💡', color: '#2563eb' }
  ],
  en: [
    { name: 'secrets', icon: '🔑', color: '#d97706' },
    { name: 'idea', icon: '💡', color: '#2563eb' }
  ]
}

export function emptyVaultData(lang: Language = 'uk'): VaultData {
  return {
    projects: [],
    tags: BUILTIN_TAGS[lang].map((t) => ({ ...t })),
    settings: { autoLockMinutes: 10, markdownHighlight: true }
  }
}

/** Why main asks to lock: 'system' = screen lock or sleep. */
export type LockReason = 'user' | 'system' | 'quit'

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
  onLockRequest(cb: (reason: LockReason) => void): void
  onSystemUnlock(cb: () => void): void
  onOpenProject(cb: (id: string) => void): void
  onOpenTasks(cb: () => void): void
  /** A line from the quick capture window to add to a project; returns the unsubscribe. */
  onCapture(cb: (id: string, text: string) => void): () => void
  copyRecoveryKey(key: string): Promise<void>
  /** Copies a #доступи value; cleared from the clipboard after 60 s. */
  copySecret(value: string): Promise<void>
  pickBackupDir(): Promise<string | null>
  backupStatus(): Promise<{ at?: string; error?: string }>
  backupNow(dir: string): Promise<{ at?: string; error?: string }>
  /** Show/hide shortcut from any app; stored outside the vault so it works while locked. */
  getGlobalShortcut(): Promise<{ enabled: boolean; registered: boolean }>
  setGlobalShortcut(enabled: boolean): Promise<{ enabled: boolean; registered: boolean }>
  /** Started by the system at login, hidden in the tray; returns what the system now reports. */
  getAutostart(): Promise<boolean>
  setAutostart(enabled: boolean): Promise<boolean>
  /** Daily 9:00 notification; keeps task and secret dates, no text, outside the vault. */
  getReminders(): Promise<boolean>
  setReminders(enabled: boolean): Promise<boolean>
  getLanguage(): Promise<Language>
  setLanguage(lang: Language): Promise<void>
  saveRecoveryKeyFile(key: string): Promise<void>
  importTextFiles(): Promise<{ projects: ProjectText[]; count: number }>
  /** Bitwarden, 1Password or KeePass CSV: one project; the file may be trashed afterwards. */
  importPasswordCsv(): Promise<{ projects: ProjectText[]; count: number }>
  /** Obsidian or any folder of notes; the folder is never trashed. */
  importNotesFolder(): Promise<{ projects: ProjectText[]; count: number }>
  trashImportedFiles(): Promise<void>
  pickEncryptedFile(): Promise<string | null>
  importEncrypted(
    password: string
  ): Promise<{ projects: ProjectText[]; attachments: Attachments } | null>
  exportMarkdown(name: string, content: string): Promise<boolean>
  exportEncrypted(
    name: string,
    projects: ProjectText[],
    attachments: Attachments,
    password: string
  ): Promise<boolean>
}

/** A project as it travels through import/export; `id`/`parentId` keep subproject structure. */
export type ProjectText = { name: string; content: string; id?: string; parentId?: string }

/** A project as the quick capture window sees it: never its text. */
export type CaptureEntry = { id: string; label: string }

/** All the quick capture window may do: it cannot read notes. */
export type CaptureApi = {
  /** Projects to write to, the last one used first; empty while locked. */
  projects(): Promise<{ language: Language; projects: CaptureEntry[] }>
  /** Adds `text` as the last line of the project and hides the window. */
  save(id: string, text: string): Promise<void>
  close(): Promise<void>
}
