/** Keyboard shortcut mapping. Pure function so it is unit-testable and engine-independent. */

export interface KeyInput {
  key: string
  control: boolean
  shift: boolean
  alt: boolean
  meta: boolean
}

export type SectionShortcut = 'bookmarks' | 'history' | 'downloads' | 'settings'

export type ShortcutAction =
  | { type: 'new-tab' }
  | { type: 'close-tab' }
  | { type: 'focus-address' }
  | { type: 'reload' }
  | { type: 'back' }
  | { type: 'forward' }
  | { type: 'next-tab' }
  | { type: 'prev-tab' }
  /** index -1 means "last tab" */
  | { type: 'select-tab'; index: number }
  | { type: 'select-workspace'; index: number }
  | { type: 'reopen-tab' }
  | { type: 'private-workspace' }
  | { type: 'focus-split'; side: 'left' | 'right' }
  | { type: 'toggle-bookmark' }
  | { type: 'open-section'; section: SectionShortcut }
  | { type: 'toggle-sidebar' }
  | { type: 'toggle-ai' }
  | { type: 'devtools' }
  | { type: 'zoom'; direction: -1 | 0 | 1 }

export function resolveShortcut(input: KeyInput): ShortcutAction | null {
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key
  const { control, shift, alt, meta } = input
  if (meta) return null

  if (control && alt && !shift) {
    if (/^[1-9]$/.test(key)) return { type: 'select-workspace', index: Number(key) - 1 }
    if (key === 'ArrowLeft') return { type: 'focus-split', side: 'left' }
    if (key === 'ArrowRight') return { type: 'focus-split', side: 'right' }
    return null
  }

  if (control && !alt) {
    if (/^[1-9]$/.test(key) && !shift) return { type: 'select-tab', index: key === '9' ? -1 : Number(key) - 1 }
    if (key === '+' || key === '=') return { type: 'zoom', direction: 1 }
    if (!shift) {
      switch (key) {
        case 't': return { type: 'new-tab' }
        case 'w': case 'F4': return { type: 'close-tab' }
        case 'l': return { type: 'focus-address' }
        case 'r': case 'F5': return { type: 'reload' }
        case 'b': return { type: 'toggle-sidebar' }
        case 'd': return { type: 'toggle-bookmark' }
        case 'h': return { type: 'open-section', section: 'history' }
        case 'j': return { type: 'open-section', section: 'downloads' }
        case ',': return { type: 'open-section', section: 'settings' }
        case 'Tab': case 'PageDown': return { type: 'next-tab' }
        case 'PageUp': return { type: 'prev-tab' }
        case '-': return { type: 'zoom', direction: -1 }
        case '0': return { type: 'zoom', direction: 0 }
      }
    } else {
      switch (key) {
        case 'Tab': return { type: 'prev-tab' }
        case 't': return { type: 'reopen-tab' }
        case 'i': return { type: 'devtools' }
        case 'r': return { type: 'reload' }
        case 'o': return { type: 'open-section', section: 'bookmarks' }
        case 'a': return { type: 'toggle-ai' }
        case 'n': return { type: 'private-workspace' }
        case '_': return { type: 'zoom', direction: -1 }
      }
    }
    return null
  }

  if (alt && !control && !shift) {
    if (key === 'ArrowLeft') return { type: 'back' }
    if (key === 'ArrowRight') return { type: 'forward' }
    if (key === 'd') return { type: 'focus-address' }
    return null
  }

  if (!control && !alt && !shift) {
    if (key === 'F5') return { type: 'reload' }
    if (key === 'F12') return { type: 'devtools' }
  }
  return null
}

/** Shown (read-only) in Settings. Keep in sync with resolveShortcut above. */
export const SHORTCUT_HELP: ReadonlyArray<{ group: string; keys: string; label: string }> = [
  { group: 'Tabs', keys: 'Ctrl+T', label: 'New tab' },
  { group: 'Tabs', keys: 'Ctrl+W', label: 'Close tab' },
  { group: 'Tabs', keys: 'Ctrl+Shift+T', label: 'Reopen the last closed tab' },
  { group: 'Tabs', keys: 'Ctrl+Shift+N', label: 'Open the private workspace' },
  { group: 'Tabs', keys: 'Ctrl+Tab / Ctrl+Shift+Tab', label: 'Next / previous tab' },
  { group: 'Tabs', keys: 'Ctrl+1 to 8, Ctrl+9', label: 'Go to tab, go to last tab' },
  { group: 'Workspaces', keys: 'Ctrl+Alt+1 to 9', label: 'Switch workspace' },
  { group: 'Split view', keys: 'Ctrl+Alt+Left / Ctrl+Alt+Right', label: 'Focus the left / right pane' },
  { group: 'Navigation', keys: 'Ctrl+L or Alt+D', label: 'Focus the address bar' },
  { group: 'Navigation', keys: 'Alt+Left / Alt+Right', label: 'Back / forward' },
  { group: 'Navigation', keys: 'Ctrl+R or F5', label: 'Reload' },
  { group: 'Pages', keys: 'Ctrl+D', label: 'Bookmark this page' },
  { group: 'Pages', keys: 'Ctrl+Plus / Ctrl+Minus / Ctrl+0', label: 'Zoom in / out / reset' },
  { group: 'Pages', keys: 'F12 or Ctrl+Shift+I', label: 'Developer tools' },
  { group: 'Browser', keys: 'Ctrl+B', label: 'Show or hide the sidebar' },
  { group: 'Browser', keys: 'Ctrl+Shift+A', label: 'AI assistant panel' },
  { group: 'Browser', keys: 'Ctrl+Shift+O', label: 'Bookmarks' },
  { group: 'Browser', keys: 'Ctrl+H', label: 'History' },
  { group: 'Browser', keys: 'Ctrl+J', label: 'Downloads' },
  { group: 'Browser', keys: 'Ctrl+,', label: 'Settings' }
]
