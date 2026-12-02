import { useCallback, useEffect, useRef } from 'react'
import type { VaultData } from '../../shared/types'

const SAVE_DELAY_MS = 1000

export function useAutosave(data: VaultData | null): { flush: () => Promise<void> } {
  const saved = useRef<VaultData | null>(null)
  const pending = useRef<VaultData | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const next = pending.current
    if (!next) return
    pending.current = null
    await window.zarubka.save(next)
    saved.current = next
  }, [])

  useEffect(() => {
    if (!data) {
      saved.current = null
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
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS)
  }, [data, flush])

  return { flush }
}
