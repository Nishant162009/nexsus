import { Bookmark, Download, History, Home, LayoutGrid, Puzzle, Settings, Sparkles } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type SectionId =
  | 'home' | 'workspaces' | 'bookmarks' | 'history'
  | 'downloads' | 'extensions' | 'settings'

export interface NavItem {
  /** 'ai' is not a page: it toggles the assistant panel beside the browsing surface. */
  id: SectionId | 'ai'
  label: string
  icon: LucideIcon
  /** Roadmap phase in which this section becomes functional. */
  phase: number
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home, phase: 1 },
  { id: 'workspaces', label: 'Workspaces', icon: LayoutGrid, phase: 3 },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, phase: 3 },
  { id: 'history', label: 'History', icon: History, phase: 3 },
  { id: 'downloads', label: 'Downloads', icon: Download, phase: 3 },
  { id: 'extensions', label: 'Extensions', icon: Puzzle, phase: 4 },
  { id: 'ai', label: 'AI Assistant', icon: Sparkles, phase: 5 },
  { id: 'settings', label: 'Settings', icon: Settings, phase: 3 }
]
