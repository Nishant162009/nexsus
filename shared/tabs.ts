/** Types shared by the main process (which owns browser state) and the interface (which displays it). */

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface LoadError {
  code: number
  /** Chromium error name, e.g. ERR_NAME_NOT_RESOLVED. */
  description: string
  url: string
}

export interface Workspace {
  id: string
  name: string
  /** true = own cookies/logins (separate browser session). false = shares the default session. */
  isolated: boolean
  /** A private workspace lives in memory only: no history, no saved tabs, nothing on disk. */
  private: boolean
  /** One of WORKSPACE_COLORS, or '' = use the accent colour. */
  color: string
  /** Up to 2 characters (an emoji or a letter), or '' = first letter of the name. */
  icon: string
}

export const WORKSPACE_COLORS = ['#8b9cff', '#6cc4a1', '#f2a65a', '#f28b82', '#e6bd45', '#c792ea', '#5ec5e6', '#a3a3ad'] as const

/** Keeps at most 2 visible characters (emoji count as one). Control characters are removed. */
export function cleanWorkspaceIcon(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e]/g, '').trim()
  return Array.from(text).slice(0, 2).join('')
}

export function cleanWorkspaceColor(raw: unknown): string {
  return typeof raw === 'string' && (WORKSPACE_COLORS as readonly string[]).includes(raw) ? raw : ''
}

export const GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan'] as const
export type GroupColor = (typeof GROUP_COLORS)[number]
export const GROUP_COLOR_HEX: Record<GroupColor, string> = {
  grey: '#9aa0a6',
  blue: '#6c9bff',
  red: '#f28b82',
  yellow: '#e6bd45',
  green: '#6fc88a',
  pink: '#ff8bcb',
  purple: '#b98af0',
  cyan: '#5fcfe3'
}

export interface TabGroup {
  id: string
  workspaceId: string
  /** Empty = unnamed (shown as its colour name). */
  name: string
  color: GroupColor
  collapsed: boolean
}

/** Two tabs shown side by side. Only exists while one of them is the active tab. */
export interface SplitState {
  leftTabId: string
  rightTabId: string
  /** Share of the width given to the left pane (0.2 - 0.8). */
  ratio: number
}

export interface TabState {
  id: string
  workspaceId: string
  pinned: boolean
  groupId: string | null
  title: string
  /** Empty string = blank "new tab" (no page loaded yet). */
  url: string
  faviconUrl: string | null
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  error: LoadError | null
  /** Ads and trackers blocked on this page. */
  blocked: number
}

export type PermissionKind = 'camera' | 'microphone' | 'location' | 'notifications' | 'clipboard'

export interface PermissionPrompt {
  id: string
  tabId: string
  origin: string
  kinds: PermissionKind[]
}

export interface BrowserSnapshot {
  /** Tabs of ALL workspaces. The interface shows the ones matching activeWorkspaceId. */
  tabs: TabState[]
  /** Active tab of the active workspace. */
  activeTabId: string | null
  workspaces: Workspace[]
  activeWorkspaceId: string
  /** Groups of ALL workspaces. */
  groups: TabGroup[]
  /** Split view of the active workspace, if any. */
  split: SplitState | null
  permissionPrompts: PermissionPrompt[]
}

/** Commands the main process asks the interface to perform. */
export type UiCommand =
  | 'focus-address'
  | 'toggle-sidebar'
  | 'open-bookmarks'
  | 'open-history'
  | 'open-downloads'
  | 'open-settings'
  | 'toggle-ai'
  /** Page right-click: open the assistant and explain the selected text. */
  | 'ai-explain-selection'
