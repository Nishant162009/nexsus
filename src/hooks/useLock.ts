import { useEffect, useState } from 'react'
import type { LockState } from '../../shared/lock'

const INITIAL: LockState = { enabled: false, locked: false, available: null }

export function useLock(): LockState {
  const [state, setState] = useState<LockState>(INITIAL)
  useEffect(() => {
    let alive = true
    void window.nexus.lock.getState().then((s) => alive && s && setState(s))
    const off = window.nexus.lock.onChanged(setState)
    return () => {
      alive = false
      off()
    }
  }, [])
  return state
}
