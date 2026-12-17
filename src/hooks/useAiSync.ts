import { useEffect } from 'react'
import { useAiStore } from '@/stores/aiStore'

/** Receives streamed answers from the main process and restores the saved conversation. */
export function useAiSync(): void {
  useEffect(() => {
    const off = window.nexus.ai.onEvent((event) => useAiStore.getState().handleEvent(event))
    void useAiStore.getState().loadHistory()
    return off
  }, [])
}
