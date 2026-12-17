import { create } from 'zustand'
import type { BrowserSnapshot, PermissionPrompt, SplitState, TabGroup, TabState } from '../../shared/tabs'

interface BrowserState {
  /** Mirror of the main process's tab state. The main process is the source of truth. */
  snapshot: BrowserSnapshot | null
  setSnapshot: (snapshot: BrowserSnapshot) => void
}

export const useBrowserStore = create<BrowserState>((set) => ({
  snapshot: null,
  setSnapshot: (snapshot) => set({ snapshot })
}))

const NO_TABS: TabState[] = []
const NO_GROUPS: TabGroup[] = []

export const useTabs = (): TabState[] => useBrowserStore((s) => s.snapshot?.tabs ?? NO_TABS)

export const useActiveTab = (): TabState | null =>
  useBrowserStore((s) => {
    const snap = s.snapshot
    return snap?.tabs.find((t) => t.id === snap.activeTabId) ?? null
  })

export const useGroups = (): TabGroup[] => useBrowserStore((s) => s.snapshot?.groups ?? NO_GROUPS)

export const useSplit = (): SplitState | null => useBrowserStore((s) => s.snapshot?.split ?? null)

export const useActivePrompt = (): PermissionPrompt | null =>
  useBrowserStore((s) => {
    const snap = s.snapshot
    if (!snap) return null
    // In split view a request from either pane is shown.
    const visible = new Set<string | null>([snap.activeTabId, snap.split?.leftTabId ?? null, snap.split?.rightTabId ?? null])
    return snap.permissionPrompts.find((p) => visible.has(p.tabId)) ?? null
  })
