import { basename, extname } from 'node:path'
import type { ProjectText } from '../shared/types'

/** RFC 4180: quoted fields may hold commas, line breaks and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (src[i + 1] === '"') field += src[++i]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

// header names used by Bitwarden, 1Password, KeePass, KeePassXC (and browsers)
const COLUMNS = {
  name: ['name', 'title', 'account'],
  url: ['url', 'login_uri', 'website', 'web site', 'uri'],
  login: ['username', 'login_username', 'login name', 'user name', 'login'],
  password: ['password', 'login_password'],
  totp: ['totp', 'login_totp', 'otpauth', 'otp'],
  notes: ['notes', 'note', 'comments'],
  group: ['folder', 'group']
}
type Column = keyof typeof COLUMNS

const oneLine = (value: string): string => value.replace(/\s*\n\s*/g, ' ').trim()

/** One project of #secrets blocks; null when the file has no login or password columns. */
export function csvToProject(fileName: string, text: string, tag: string): ProjectText | null {
  const [header = [], ...rows] = parseCsv(text)
  const names = header.map((h) => h.trim().toLowerCase())
  const index = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, aliases]) => [
      key,
      names.findIndex((n) => aliases.includes(n))
    ])
  ) as Record<Column, number>
  if (index.login < 0 && index.password < 0) return null
  const cell = (row: string[], key: Column): string => row[index[key]] ?? ''

  const groups = new Map<string, string[]>([['', []]])
  for (const row of rows) {
    if (row.every((v) => !v.trim())) continue
    const url = oneLine(cell(row, 'url'))
    const login = oneLine(cell(row, 'login'))
    const name = oneLine(cell(row, 'name')) || url || login
    const lines = [`${name} #${tag}`]
    if (url) lines.push(`url: ${url}`)
    if (login) lines.push(`login: ${login}`)
    const password = oneLine(cell(row, 'password'))
    if (password) lines.push(`password: ${password}`)
    const totp = oneLine(cell(row, 'totp'))
    if (totp) lines.push(`2fa: ${totp}`)
    for (const note of cell(row, 'notes').split(/\r?\n/))
      if (note.trim()) lines.push(`notes: ${note.trim()}`)
    const group = oneLine(cell(row, 'group'))
    groups.set(group, [...(groups.get(group) ?? []), ...lines, ''])
  }
  const content = [...groups].flatMap(([group, lines]) =>
    group ? [`## ${group}`, '', ...lines] : lines
  )
  return { name: basename(fileName, extname(fileName)), content: content.join('\n') }
}
