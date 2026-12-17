import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { GROUP_COLORS, type TabGroup } from '../../shared/tabs'
import type { TabManager } from './TabManager'

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
const groupLabel = (g: TabGroup): string => g.name || `${capitalise(g.color)} group`

/**
 * Right-click menus are native (not drawn by the interface): a native menu can open above the page
 * views, which the interface cannot.
 */
export function popupTabMenu(win: BrowserWindow, tabs: TabManager, tabId: string): void {
  const snap = tabs.snapshot()
  const tab = snap.tabs.find((t) => t.id === tabId)
  if (!tab) return
  const active = snap.tabs.find((t) => t.id === snap.activeTabId)
  const groups = snap.groups.filter((g) => g.workspaceId === tab.workspaceId)
  const otherWorkspaces = snap.workspaces.filter((w) => w.id !== tab.workspaceId)

  const items: MenuItemConstructorOptions[] = [
    { label: tab.pinned ? 'Unpin tab' : 'Pin tab', click: () => tabs.pinTab(tabId, !tab.pinned) },
    { label: 'Duplicate tab', enabled: tab.url !== '', click: () => tabs.duplicateTab(tabId) },
    { type: 'separator' }
  ]

  if (!tab.pinned) {
    items.push({ label: 'Add to new group', click: () => tabs.createGroupWithTab(tabId) })
    const targets = groups.filter((g) => g.id !== tab.groupId)
    if (targets.length > 0) {
      items.push({ label: 'Add to group', submenu: targets.map((g) => ({ label: groupLabel(g), click: () => tabs.setTabGroup(tabId, g.id) })) })
    }
    if (tab.groupId) items.push({ label: 'Remove from group', click: () => tabs.setTabGroup(tabId, null) })
    items.push({ type: 'separator' })
  }

  const canSplit = !!active && active.id !== tabId && tab.url !== '' && active.workspaceId === tab.workspaceId
  if (canSplit) items.push({ label: 'Show next to the current tab', click: () => tabs.splitWith(tabId) })
  if (otherWorkspaces.length > 0) {
    items.push({ label: 'Move to workspace', submenu: otherWorkspaces.map((w) => ({ label: w.name, click: () => tabs.moveTabToWorkspace(tabId, w.id) })) })
  }
  if (canSplit || otherWorkspaces.length > 0) items.push({ type: 'separator' })

  items.push(
    { label: 'Close tab', click: () => tabs.closeTab(tabId) },
    { label: 'Close other tabs', click: () => tabs.closeOtherTabs(tabId) }
  )
  Menu.buildFromTemplate(items).popup({ window: win })
}

export function popupGroupMenu(win: BrowserWindow, tabs: TabManager, groupId: string): void {
  const group = tabs.snapshot().groups.find((g) => g.id === groupId)
  if (!group) return
  const items: MenuItemConstructorOptions[] = [
    { label: 'Rename group', click: () => tabs.requestGroupRename(groupId) },
    { label: group.collapsed ? 'Expand group' : 'Collapse group', click: () => tabs.toggleGroupCollapsed(groupId) },
    {
      label: 'Colour',
      submenu: GROUP_COLORS.map((c) => ({ label: capitalise(c), type: 'radio' as const, checked: c === group.color, click: () => tabs.setGroupColor(groupId, c) }))
    },
    { type: 'separator' },
    { label: 'Ungroup', click: () => tabs.ungroup(groupId) },
    { label: 'Close group', click: () => tabs.closeGroup(groupId) }
  ]
  Menu.buildFromTemplate(items).popup({ window: win })
}
