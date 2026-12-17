import { GROUP_COLORS, type GroupColor } from './tabs.ts'
import { isWebUrl } from './url.ts'

/** What is remembered between runs so tabs can come back. Blank tabs are never saved. */
export interface SavedTab {
  id: string
  workspaceId: string
  url: string
  title: string
  faviconUrl: string | null
  pinned: boolean
  groupId: string | null
}

export interface SavedGroup {
  id: string
  workspaceId: string
  name: string
  color: GroupColor
  collapsed: boolean
}

export interface SavedSession {
  version: 1
  activeWorkspaceId: string | null
  activeTabByWorkspace: Record<string, string>
  tabs: SavedTab[]
  groups: SavedGroup[]
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

/**
 * Validates a saved session. Never throws. Drops tabs for workspaces that no longer exist,
 * non-http(s) addresses, duplicate ids, and fixes up dangling group/active references.
 */
export function sanitizeSession(raw: unknown, workspaceIds: readonly string[]): SavedSession | null {
  if (!isObj(raw)) return null
  const known = new Set(workspaceIds)

  const groupMap = new Map<string, SavedGroup>()
  for (const g of (Array.isArray(raw.groups) ? raw.groups : []).slice(0, 100)) {
    if (!isObj(g)) continue
    const id = str(g.id, 64)
    const workspaceId = str(g.workspaceId, 64)
    if (!id || groupMap.has(id) || !known.has(workspaceId)) continue
    const color = (GROUP_COLORS as readonly string[]).includes(g.color as string) ? (g.color as GroupColor) : 'grey'
    groupMap.set(id, { id, workspaceId, name: str(g.name, 40), color, collapsed: g.collapsed === true })
  }

  const tabs: SavedTab[] = []
  const seen = new Set<string>()
  for (const t of (Array.isArray(raw.tabs) ? raw.tabs : []).slice(0, 300)) {
    if (!isObj(t)) continue
    const id = str(t.id, 64)
    const workspaceId = str(t.workspaceId, 64)
    const url = str(t.url, 2048)
    if (!id || seen.has(id) || !known.has(workspaceId) || !isWebUrl(url)) continue
    seen.add(id)
    const pinned = t.pinned === true
    const wantedGroup = typeof t.groupId === 'string' ? groupMap.get(t.groupId) : undefined
    const favicon = str(t.faviconUrl, 2048)
    tabs.push({
      id,
      workspaceId,
      url,
      title: str(t.title, 300),
      faviconUrl: favicon.startsWith('https://') ? favicon : null,
      pinned,
      groupId: !pinned && wantedGroup && wantedGroup.workspaceId === workspaceId ? wantedGroup.id : null
    })
  }

  const usedGroups = new Set(tabs.map((t) => t.groupId).filter((g): g is string => g !== null))
  const groups = [...groupMap.values()].filter((g) => usedGroups.has(g.id))

  const activeTabByWorkspace: Record<string, string> = {}
  if (isObj(raw.activeTabByWorkspace)) {
    for (const [ws, tabId] of Object.entries(raw.activeTabByWorkspace)) {
      if (typeof tabId === 'string' && tabs.some((t) => t.id === tabId && t.workspaceId === ws)) activeTabByWorkspace[ws] = tabId
    }
  }

  const active = typeof raw.activeWorkspaceId === 'string' && known.has(raw.activeWorkspaceId) ? raw.activeWorkspaceId : null
  return { version: 1, activeWorkspaceId: active, activeTabByWorkspace, tabs, groups }
}
