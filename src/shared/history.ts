import type { Snapshot, VaultData } from './types'

export const MAX_SNAPSHOTS = 50
const SNAPSHOT_EVERY_MS = 15 * 60_000
const KEEP_MS = 30 * 24 * 60 * 60_000
// a longer middle is marked whole rather than compared: the table would take too much memory
const MAX_DIFF_CELLS = 4_000_000

type History = Record<string, Snapshot[]>

function prune(history: History, now: Date): History {
  const oldest = now.getTime() - KEEP_MS
  return Object.fromEntries(
    Object.entries(history).map(([id, list]) => [
      id,
      list.filter((s) => Date.parse(s.at) >= oldest).slice(-MAX_SNAPSHOTS)
    ])
  )
}

const withSnapshot = (history: History, id: string, content: string, now: Date): History =>
  prune({ ...history, [id]: [...(history[id] ?? []), { at: now.toISOString(), content }] }, now)

/**
 * Called on every change: keeps the text a project had before it changed, at most once per
 * 15 minutes of work on it, and drops the history of projects deleted for good.
 */
export function recordHistory(prev: VaultData, next: VaultData, now: Date): VaultData {
  if (prev.projects === next.projects && prev.trash === next.trash) return next
  let history = next.history ?? {}
  let changed = false
  const before = new Map(prev.projects.map((p) => [p.id, p]))
  for (const p of next.projects) {
    const old = before.get(p.id)
    if (!old || old.content === p.content) continue
    const last = history[p.id]?.at(-1)
    if (
      last &&
      (now.getTime() - Date.parse(last.at) < SNAPSHOT_EVERY_MS || last.content === old.content)
    )
      continue
    history = withSnapshot(history, p.id, old.content, now)
    changed = true
  }
  const alive = new Set(
    [...next.projects, ...(next.trash ?? []).map((t) => t.project)].map((p) => p.id)
  )
  const gone = Object.keys(history).filter((id) => !alive.has(id))
  if (gone.length > 0) {
    history = Object.fromEntries(Object.entries(history).filter(([id]) => alive.has(id)))
    changed = true
  }
  return changed ? { ...next, history } : next
}

/** Puts an old version back; the current text goes into the history first. */
export function restoreVersion(data: VaultData, id: string, content: string, now: Date): VaultData {
  let history = data.history ?? {}
  const projects = data.projects.map((p) => {
    if (p.id !== id) return p
    history = withSnapshot(history, id, p.content, now)
    return { ...p, content, updatedAt: now.toISOString() }
  })
  return { ...data, history, projects }
}

/** Indexes of lines in `old` that `current` no longer has: the ones outside their longest common run. */
export function changedLines(old: string[], current: string[]): Set<number> {
  let start = 0
  while (start < old.length && start < current.length && old[start] === current[start]) start++
  let endOld = old.length
  let endNow = current.length
  while (endOld > start && endNow > start && old[endOld - 1] === current[endNow - 1]) {
    endOld--
    endNow--
  }
  const a = old.slice(start, endOld)
  const b = current.slice(start, endNow)
  const changed = new Set<number>()
  if (a.length * b.length > MAX_DIFF_CELLS) {
    for (let i = start; i < endOld; i++) changed.add(i)
    return changed
  }
  // lcs[i][j]: length of the longest common run of a[i..] and b[j..]
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  let i = 0
  let j = 0
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) {
      i++
      j++
    } else if (j < b.length && lcs[i][j + 1] > lcs[i + 1][j]) j++
    else changed.add(start + i++)
  }
  return changed
}
