import type { LockReason } from '../shared/types'

/**
 * Asks the renderer to lock (it saves unsaved text first) and locks main itself if the renderer
 * has not done so within `graceMs`, so a hung or hijacked renderer cannot keep the key alive.
 * Repeated requests share one pending deadline.
 */
export function createLockRequester(opts: {
  isUnlocked: () => boolean
  askRenderer: (reason: LockReason) => void
  forceLock: () => void
  graceMs: number
}): (reason: LockReason) => void {
  let deadline: NodeJS.Timeout | undefined
  return (reason) => {
    if (!opts.isUnlocked()) return
    opts.askRenderer(reason)
    if (deadline) return
    deadline = setTimeout(() => {
      deadline = undefined
      if (opts.isUnlocked()) opts.forceLock()
    }, opts.graceMs)
  }
}
