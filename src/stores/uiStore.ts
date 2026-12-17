import { create } from 'zustand'
import type { SectionId } from '@/config/navigation'

interface UiState {
  /** What is on screen: the sidebar is open because it is pinned (Ctrl+B) or the pointer is on it. */
  sidebarExpanded: boolean
  /** Kept open on purpose (Ctrl+B). Not remembered between runs: NEXUS starts with the sidebar closed. */
  sidebarPinned: boolean
  sidebarHover: boolean
  /** "home" is the browsing surface (tabs + pages). */
  activeSection: SectionId
  /** Incremented whenever something asks the address bar to take focus. */
  addressFocusToken: number
  /** Homepage widget edit mode (drag, resize, add, remove). */
  homeEditing: boolean
  selectedWidgetId: string | null
  selectWidget: (id: string | null) => void
  /** Tab group whose name is being edited in the sidebar. */
  renamingGroupId: string | null
  /** The AI assistant panel beside the page. */
  aiPanelOpen: boolean
  /** Zen layout: the top bar is showing because the pointer is at the top edge (or the address bar is being used). */
  chromeShown: boolean
  setChromeShown: (shown: boolean) => void
  toggleSidebar: () => void
  setSidebarHover: (hover: boolean) => void
  setSection: (id: SectionId) => void
  requestAddressFocus: () => void
  setHomeEditing: (editing: boolean) => void
  setRenamingGroup: (id: string | null) => void
  toggleAiPanel: () => void
  openAiPanel: () => void
  closeAiPanel: () => void
}

export const useUiStore = create<UiState>((set) => ({
  sidebarExpanded: false,
  sidebarPinned: false,
  sidebarHover: false,
  chromeShown: false,
  setChromeShown: (chromeShown) => set({ chromeShown }),
  activeSection: 'home',
  addressFocusToken: 0,
  homeEditing: false,
  selectedWidgetId: null,
  selectWidget: (selectedWidgetId) => set({ selectedWidgetId }),
  renamingGroupId: null,
  aiPanelOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarPinned: !s.sidebarPinned, sidebarExpanded: !s.sidebarPinned || s.sidebarHover })),
  setSidebarHover: (sidebarHover) => set((s) => ({ sidebarHover, sidebarExpanded: s.sidebarPinned || sidebarHover })),
  setSection: (activeSection) => set({ activeSection }),
  requestAddressFocus: () => set((s) => ({ addressFocusToken: s.addressFocusToken + 1 })),
  setHomeEditing: (homeEditing) => set(homeEditing ? { homeEditing } : { homeEditing, selectedWidgetId: null }),
  setRenamingGroup: (renamingGroupId) => set({ renamingGroupId }),
  // The panel lives beside the page, so showing it also returns to the browsing surface.
  toggleAiPanel: () => set((s) => (s.activeSection !== 'home' ? { aiPanelOpen: true, activeSection: 'home' } : { aiPanelOpen: !s.aiPanelOpen })),
  openAiPanel: () => set({ aiPanelOpen: true, activeSection: 'home' }),
  closeAiPanel: () => set({ aiPanelOpen: false })
}))
