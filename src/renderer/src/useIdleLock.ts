import { useEffect, useRef } from 'react'

const ACTIVITY = ['keydown', 'mousedown', 'mousemove', 'wheel'] as const

export function useIdleLock(minutes: number | null, onIdle: () => void): void {
  const onIdleRef = useRef(onIdle)
  useEffect(() => {
    onIdleRef.current = onIdle
  })

  useEffect(() => {
    if (minutes === null) return
    let timer = window.setTimeout(() => onIdleRef.current(), minutes * 60_000)
    const reset = (): void => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => onIdleRef.current(), minutes * 60_000)
    }
    for (const e of ACTIVITY) window.addEventListener(e, reset, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const e of ACTIVITY) window.removeEventListener(e, reset)
    }
  }, [minutes])
}
