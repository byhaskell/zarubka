import { isAbsolute } from 'node:path'
import type { Project, ProjectText, TagStyle, TrashEntry, VaultData } from '../shared/types'

type Obj = Record<string, unknown>

export const isString = (v: unknown): v is string => typeof v === 'string'
export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const optional = (v: unknown, check: (v: unknown) => boolean): boolean =>
  v === undefined || check(v)
const arrayOf = <T>(v: unknown, check: (item: unknown) => item is T): v is T[] =>
  Array.isArray(v) && v.every(check)

export const isAbsolutePath = (v: unknown): v is string => isString(v) && isAbsolute(v)

function isProject(v: unknown): v is Project {
  return (
    isObject(v) &&
    isString(v.id) &&
    isString(v.name) &&
    isString(v.content) &&
    isString(v.createdAt) &&
    isString(v.updatedAt) &&
    optional(v.parentId, isString)
  )
}

const isTrashEntry = (v: unknown): v is TrashEntry =>
  isObject(v) && isProject(v.project) && isString(v.deletedAt)

const isTagStyle = (v: unknown): v is TagStyle =>
  isObject(v) && isString(v.name) && isString(v.icon) && isString(v.color)

const isAutoLockMinutes = (v: unknown): boolean =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 240

export function isVaultData(v: unknown): v is VaultData {
  if (!isObject(v) || !isObject(v.settings)) return false
  const s = v.settings
  return (
    arrayOf(v.projects, isProject) &&
    optional(v.trash, (t) => arrayOf(t, isTrashEntry)) &&
    arrayOf(v.tags, isTagStyle) &&
    isAutoLockMinutes(s.autoLockMinutes) &&
    optional(s.markdownHighlight, isBoolean) &&
    optional(s.backupDir, isAbsolutePath)
  )
}

const isProjectText = (v: unknown): v is ProjectText =>
  isObject(v) &&
  isString(v.name) &&
  isString(v.content) &&
  optional(v.id, isString) &&
  optional(v.parentId, isString)

export const isProjectTexts = (v: unknown): v is ProjectText[] => arrayOf(v, isProjectText)
