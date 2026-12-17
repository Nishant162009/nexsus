import { useEffect } from 'react'
import type { SectionId } from '@/config/navigation'
import type { BrowserSnapshot, UiCommand } from '../../shared/tabs'
import { useAiStore } from '@/stores/aiStore'
import { useBrowserStore } from '@/stores/browserStore'
import { useUiStore } from '@/stores/uiStore'

const SECTION_COMMANDS: Partial<Record<UiCommand, SectionId>> = {
  'open-bookmarks': 'bookmarks',
  'open-history': 'history',
  'open-downloads': 'downloads',
  'open-settings': 'settings'
}

/** Keeps the interface in sync with the main process and relays main-process commands. */
export function useBrowserSync(): void {
  useEffect(() => {
    const api = window.nexus.browser
    let lastActive: string | null = null

    const apply = (snapshot: BrowserSnapshot): void => {
      useBrowserStore.getState().setSnapshot(snapshot)
      if (snapshot.activeTabId !== lastActive) {
        lastActive = snapshot.activeTabId
        // Switching or opening a tab (or workspace) always returns to the browsing surface.
        if (lastActive) useUiStore.getState().setSection('home')
      }
    }

    // Subscribe first, then fetch, so no update can be missed in between.
    const offState = api.onStateChanged(apply)
    const offCommand = api.onCommand((command) => {
      const ui = useUiStore.getState()
      const section = SECTION_COMMANDS[command]
      if (section) ui.setSection(section)
      else if (command === 'toggle-sidebar') ui.toggleSidebar()
      else if (command === 'toggle-ai') ui.toggleAiPanel()
      else if (command === 'ai-explain-selection') {
        ui.openAiPanel()
        useAiStore.getState().askQuickAction('explain')
      }
      else ui.requestAddressFocus()
    })
    const offRename = api.onGroupRenameRequested((groupId) => useUiStore.getState().setRenamingGroup(groupId))
    void api.getState().then(apply)

    return () => {
      offState()
      offCommand()
      offRename()
    }
  }, [])
}
