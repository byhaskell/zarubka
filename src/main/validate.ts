import { isAbsolute } from 'node:path'
import { ATTACHMENT_ID } from '../shared/attachments'
import { MAX_SNAPSHOTS } from '../shared/history'
import {
  type Attachments,
  MAX_NAME_CHARS,
  MAX_RECENT,
  type Project,
  type ProjectText,
  type Snapshot,
  type TagStyle,
  type TrashEntry,
  type VaultData
} from '../shared/types'
import { decodeBase64 } from './vault/crypto'
import { MAX_VAULT_BYTES } from './vault/file'

type Obj = Record<string, unknown>

// IPC and import limits: far above real use, low enough to keep a forged message from eating memory
export const MAX_PASSWORD_CHARS = 4096
export const MAX_RECOVERY_KEY_CHARS = 256
export { MAX_NAME_CHARS }
export const MAX_SECRET_CHARS = 64 * 1024
export const MAX_CONTENT_CHARS = 64 * 1024 * 1024
export const MAX_IMPORT_PROJECTS = 10_000
export const MAX_IMPORT_PROJECT_CHARS = 16 * 1024 * 1024
export const MAX_ATTACHMENT_CHARS = 6 * 1024 * 1024
export const MAX_ATTACHMENTS = 10_000
export const MAX_ID_CHARS = 256
export const MAX_PROJECTS = 100_000
export const MAX_TAGS = 10_000
// Windows' extended-length path limit; macOS and Linux stop far below it
export const MAX_PATH_CHARS = 32_767
// the vault file holds the data as base64, so data from any file readContainer accepts fits
export const MAX_VAULT_DATA_CHARS = (MAX_VAULT_BYTES / 4) * 3

export const isString = (v: unknown): v is string => typeof v === 'string'
export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
export const isStringUpTo =
  (max: number) =>
  (v: unknown): v is string =>
    isString(v) && v.length <= max
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const optional = (v: unknown, check: (v: unknown) => boolean): boolean =>
  v === undefined || check(v)
const arrayOf = <T>(v: unknown, max: number, check: (item: unknown) => item is T): v is T[] =>
  Array.isArray(v) && v.length <= max && v.every(check)

export const isAbsolutePath = (v: unknown): v is string =>
  isStringUpTo(MAX_PATH_CHARS)(v) && isAbsolute(v)

// the exact shape Date.prototype.toISOString produces, which is the only way the app writes dates
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const isIsoDate = (v: unknown): boolean =>
  isString(v) && ISO_DATE.test(v) && !Number.isNaN(Date.parse(v))

function isProject(v: unknown): v is Project {
  return (
    isObject(v) &&
    isStringUpTo(MAX_ID_CHARS)(v.id) &&
    v.id !== '' &&
    isStringUpTo(MAX_NAME_CHARS)(v.name) &&
    isStringUpTo(MAX_CONTENT_CHARS)(v.content) &&
    isIsoDate(v.createdAt) &&
    isIsoDate(v.updatedAt) &&
    optional(v.parentId, isStringUpTo(MAX_ID_CHARS)) &&
    optional(v.template, isBoolean) &&
    optional(v.pinned, isBoolean)
  )
}

function isSavedView(v: unknown): boolean {
  if (!isObject(v)) return false
  switch (v.kind) {
    case 'project':
      return isStringUpTo(MAX_ID_CHARS)(v.id)
    case 'tag':
      return isStringUpTo(MAX_NAME_CHARS)(v.tag)
    case 'tasks':
      return isBoolean(v.done)
    default:
      return v.kind === 'settings' || v.kind === 'trash'
  }
}

const isCursors = (v: unknown): boolean =>
  isObject(v) &&
  Object.keys(v).length <= MAX_PROJECTS &&
  Object.values(v).every((n) => Number.isInteger(n) && (n as number) >= 0)

const isUi = (v: unknown): boolean =>
  isObject(v) &&
  optional(v.recent, (r) => arrayOf(r, MAX_RECENT, isStringUpTo(MAX_ID_CHARS))) &&
  optional(v.lastView, isSavedView) &&
  optional(v.cursors, isCursors) &&
  optional(v.overviewHidden, isBoolean)

const isTrashEntry = (v: unknown): v is TrashEntry =>
  isObject(v) && isProject(v.project) && isIsoDate(v.deletedAt)

const isSnapshot = (v: unknown): v is Snapshot =>
  isObject(v) && isIsoDate(v.at) && isStringUpTo(MAX_CONTENT_CHARS)(v.content)

// keyed by project id: those in the trash keep theirs too
const isHistory = (v: unknown): boolean =>
  isObject(v) &&
  Object.keys(v).length <= MAX_PROJECTS * 2 &&
  Object.entries(v).every(
    ([id, list]) => isStringUpTo(MAX_ID_CHARS)(id) && arrayOf(list, MAX_SNAPSHOTS, isSnapshot)
  )

const isTagStyle = (v: unknown): v is TagStyle =>
  isObject(v) &&
  isStringUpTo(MAX_NAME_CHARS)(v.name) &&
  isStringUpTo(MAX_NAME_CHARS)(v.icon) &&
  isStringUpTo(MAX_NAME_CHARS)(v.color)

export function isAttachments(v: unknown): v is Attachments {
  if (!isObject(v)) return false
  const entries = Object.entries(v)
  return (
    entries.length <= MAX_ATTACHMENTS &&
    entries.every(
      ([id, data]) =>
        ATTACHMENT_ID.test(id) &&
        isStringUpTo(MAX_ATTACHMENT_CHARS)(data) &&
        decodeBase64(data) !== null
    )
  )
}

const isAutoLockMinutes = (v: unknown): boolean =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 240

const uniqueIds = (projects: Project[]): boolean =>
  new Set(projects.map((p) => p.id)).size === projects.length

/**
 * One level of nesting: a parent that exists must be top-level itself. A parentId pointing at a
 * missing project is allowed, the app shows such an orphan as top-level (orderedProjects).
 */
function validNesting(projects: Project[]): boolean {
  const byId = new Map(projects.map((p) => [p.id, p]))
  return projects.every((p) => {
    const parent = p.parentId === undefined ? undefined : byId.get(p.parentId)
    return !parent || parent.parentId === undefined || !byId.has(parent.parentId)
  })
}

/**
 * True if `v` would serialize to at most MAX_VAULT_DATA_CHARS: every string, key and array slot
 * counts, however deep, so fields no check above knows about count too. Stops once over.
 */
export function fitsInVault(v: unknown): boolean {
  let total = 0
  const pending = [v]
  while (pending.length > 0) {
    const item = pending.pop()
    if (typeof item === 'string') total += item.length
    else if (Array.isArray(item)) total += item.length + 1
    else if (isObject(item)) for (const key of Object.keys(item)) total += key.length + 1
    else total += 1
    // checked before walking in: a huge array or object is refused by its size alone
    if (total > MAX_VAULT_DATA_CHARS) return false
    if (typeof item === 'object' && item !== null)
      for (const x of Object.values(item)) pending.push(x)
  }
  return true
}

export function isVaultData(v: unknown): v is VaultData {
  if (!isObject(v) || !isObject(v.settings) || !fitsInVault(v)) return false
  const s = v.settings
  if (
    !arrayOf(v.projects, MAX_PROJECTS, isProject) ||
    !optional(v.trash, (t) => arrayOf(t, MAX_PROJECTS, isTrashEntry)) ||
    !optional(v.attachments, isAttachments) ||
    !optional(v.ui, isUi) ||
    !optional(v.history, isHistory) ||
    !arrayOf(v.tags, MAX_TAGS, isTagStyle) ||
    !isAutoLockMinutes(s.autoLockMinutes) ||
    !optional(s.markdownHighlight, isBoolean) ||
    !optional(s.contentProtection, isBoolean) ||
    !optional(s.backupDir, isAbsolutePath)
  )
    return false
  const all = [
    ...v.projects,
    ...((v.trash as TrashEntry[] | undefined) ?? []).map((t) => t.project)
  ]
  return uniqueIds(all) && validNesting(v.projects)
}

const isProjectText = (v: unknown): v is ProjectText =>
  isObject(v) &&
  isStringUpTo(MAX_NAME_CHARS)(v.name) &&
  isStringUpTo(MAX_IMPORT_PROJECT_CHARS)(v.content) &&
  optional(v.id, isStringUpTo(MAX_NAME_CHARS)) &&
  optional(v.parentId, isStringUpTo(MAX_NAME_CHARS))

export const isProjectTexts = (v: unknown): v is ProjectText[] =>
  arrayOf(v, MAX_IMPORT_PROJECTS, isProjectText)

/** What an encrypted export (.zrbx) decrypts to. */
export const isExportData = (
  v: unknown
): v is { projects: ProjectText[]; attachments?: Attachments } =>
  isObject(v) && isProjectTexts(v.projects) && optional(v.attachments, isAttachments)
