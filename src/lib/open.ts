import { useUiStore } from '@/stores/uiStore'

/** Open a page from a list (bookmarks, history, ...): reuse a blank tab, otherwise open a new one. */
export function openUrl(url: string): void {
  useUiStore.getState().setSection('home')
  void window.nexus.browser.openUrl(url)
}
