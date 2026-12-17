import { useEffect, useState } from 'react'
import type { AppInfo } from '../../shared/ipc'

interface State {
  info: AppInfo | null
  latencyMs: number | null
  error: string | null
}

/** Fetches runtime info over secure IPC and measures the round-trip. */
export function useAppInfo(): State {
  const [state, setState] = useState<State>({ info: null, latencyMs: null, error: null })

  useEffect(() => {
    const start = performance.now()
    window.nexus.app
      .getInfo()
      .then((info) => setState({ info, latencyMs: performance.now() - start, error: null }))
      .catch((e: unknown) =>
        setState({ info: null, latencyMs: null, error: e instanceof Error ? e.message : 'IPC call failed' })
      )
  }, [])

  return state
}
