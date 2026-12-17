import type { NexusApi } from '../../shared/ipc'

declare global {
  interface Window {
    /** Injected by electron/preload.ts via contextBridge. */
    nexus: NexusApi
  }
}

export {}
