import type { TabGroup, TabState } from './tabs.ts'

export type TabListItem =
  | { kind: 'pinned'; tabs: TabState[] }
  | { kind: 'group'; group: TabGroup; tabs: TabState[] }
  | { kind: 'tab'; tab: TabState }

/**
 * Turns one workspace's tabs (in order) into what the sidebar draws:
 * pinned tiles first, then ungrouped tabs and groups in order of first appearance.
 * A tab whose group does not exist is treated as ungrouped. Groups never appear empty.
 */
export function buildTabList(tabs: TabState[], groups: TabGroup[]): TabListItem[] {
  const items: TabListItem[] = []
  const pinned = tabs.filter((t) => t.pinned)
  if (pinned.length > 0) items.push({ kind: 'pinned', tabs: pinned })

  const groupItems = new Map<string, Extract<TabListItem, { kind: 'group' }>>()
  for (const tab of tabs) {
    if (tab.pinned) continue
    const group = tab.groupId ? groups.find((g) => g.id === tab.groupId) : undefined
    if (!group) {
      items.push({ kind: 'tab', tab })
      continue
    }
    let item = groupItems.get(group.id)
    if (!item) {
      item = { kind: 'group', group, tabs: [] }
      groupItems.set(group.id, item)
      items.push(item)
    }
    item.tabs.push(tab)
  }
  return items
}
