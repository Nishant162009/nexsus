import { useEffect, useState } from 'react'
import { initialUpdateState, type UpdateState } from '../../shared/updates'

export function useUpdates(): UpdateState {
  const [state, setState] = useState<UpdateState>(() => initialUpdateState(false))
  useEffect(() => {
    let alive = true
    window.nexus.updates
      .getState()
      .then((s) => alive && setState(s))
      .catch(() => alive && setState((s) => ({ ...s, status: 'error', error: 'Could not read the update status.' })))
    const off = window.nexus.updates.onChanged(setState)
    return () => {
      alive = false
      off()
    }
  }, [])
  return state
}
