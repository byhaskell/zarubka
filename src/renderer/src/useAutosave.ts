import { useCallback, useEffect, useRef, useState } from 'react'
import type { VaultData } from '../../shared/types'

const SAVE_DELAY_MS = 1000

export function useAutosave(data: VaultData | null): {
  flush: () => Promise<void>
  error: string | null
  clearError: () => void
} {
  const saved = useRef<VaultData | null>(null)
  const pending = useRef<VaultData | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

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
    saved.current = next
    setError(null)
  }, [])

  useEffect(() => {
    if (!data) {
      saved.current = null
      pending.current = null
      return
    }
    // first snapshot after unlock is already on disk
    if (saved.current === null) {
      saved.current = data
      return
    }
    if (data === saved.current) return
    pending.current = data
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => flush().catch(() => {}), SAVE_DELAY_MS)
  }, [data, flush])

  const clearError = useCallback(() => setError(null), [])

  return { flush, error, clearError }
}
