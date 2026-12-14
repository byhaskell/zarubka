import { useCallback, useRef, useState } from 'react'
import type { VaultData } from '../../shared/types'
import { recordHistory } from '../../shared/history'

const SAVE_DELAY_MS = 1000

/** Where the user was (`ui`) is saved too, but only edits count as unsaved work. */
const sameWork = (a: VaultData | null, b: VaultData | null): boolean =>
  (Object.keys({ ...a, ...b }) as (keyof VaultData)[]).every((k) => k === 'ui' || a?.[k] === b?.[k])

/**
 * Vault data with debounced saving. Edits are queued synchronously in `update`,
 * so a lock or quit that arrives right after a keystroke still flushes it.
 */
export function useAutosave(): {
  data: VaultData | null
  /** Replace the snapshot without saving: it came from disk (unlock) or is gone (lock). */
  load: (data: VaultData | null) => void
  update: (fn: (data: VaultData) => VaultData) => void
  flush: () => Promise<void>
  error: string | null
  clearError: () => void
  status: 'saved' | 'draft'
} {
  const [data, setData] = useState<VaultData | null>(null)
  const [savedData, setSavedData] = useState<VaultData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const current = useRef<VaultData | null>(null)
  const pending = useRef<VaultData | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const next = pending.current
    if (!next) return
    pending.current = null
    try {
      await window.zarubka.save(next)
    } catch (err) {
      // keep the snapshot so the next flush retries it, unless newer edits replaced it
      pending.current ??= next
      setError((err as Error).message)
      throw err
    }
    setSavedData(next)
    setError(null)
  }, [])

  const load = useCallback((next: VaultData | null) => {
    window.clearTimeout(timer.current)
    current.current = next
    pending.current = null
    setData(next)
    setSavedData(next)
  }, [])

  const update = useCallback(
    (fn: (data: VaultData) => VaultData) => {
      if (!current.current) return
      const next = recordHistory(current.current, fn(current.current), new Date())
      current.current = next
      pending.current = next
      setData(next)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => flush().catch(() => {}), SAVE_DELAY_MS)
    },
    [flush]
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    data,
    load,
    update,
    flush,
    error,
    clearError,
    status: sameWork(data, savedData) ? 'saved' : 'draft'
  }
}
