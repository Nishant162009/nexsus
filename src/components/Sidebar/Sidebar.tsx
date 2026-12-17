import { useEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Plus } from 'lucide-react'
import { NAV_ITEMS } from '@/config/navigation'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'
import { TabList } from '@/components/Tabs/TabList'
import { TabPreviewCard, useTabPreview } from '@/components/Tabs/TabPreview'
import { useSettings } from '@/stores/settingsStore'
import { useLibrary } from '@/stores/libraryStore'
import { BrowserMenu } from './BrowserMenu'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

function SidebarButton({
  icon: Icon,
  label,
  title,
  active = false,
  badge = false,
  onClick
}: {
  icon: LucideIcon
  label: string
  title?: string
  active?: boolean
  badge?: boolean
  onClick: () => void
}) {
  const expanded = useUiStore((s) => s.sidebarExpanded)
  return (
    <button
      type="button"
      title={title ?? label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={cn(
        'relative flex h-[var(--row-h)] w-full shrink-0 items-center gap-3 overflow-hidden rounded-lg px-[13px] transition-colors',
        active ? 'bg-fg/[0.07] text-fg' : 'text-muted hover:bg-fg/[0.04] hover:text-fg'
      )}
    >
      {active && <span className="absolute left-0 top-2.5 h-4 w-[2px] rounded-full bg-accent" />}
      <Icon size={16} strokeWidth={1.75} className="shrink-0" />
      <span className={cn('whitespace-nowrap', !expanded && 'sr-only')}>{label}</span>
      {badge && <span aria-label="Download in progress" className="ml-auto h-2 w-2 shrink-0 rounded-full bg-accent" />}
    </button>
  )
}

/** Width of the closed sidebar, and the pause (ms) before it opens or closes so a passing pointer does not trigger it. */
export const RAIL_WIDTH = 60
const OPEN_DELAY = 140
const CLOSE_DELAY = 280

export function Sidebar() {
  const expanded = useUiStore((s) => s.sidebarExpanded)
  const pinned = useUiStore((s) => s.sidebarPinned)
  const setHover = useUiStore((s) => s.setSidebarHover)
  const right = useSettings((s) => s.settings.appearance.sidebar.position === 'right')
  const zen = useSettings((s) => s.settings.appearance.layout === 'zen')
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    // A native page view takes the pointer and focus without telling the interface, so also close on blur.
    const close = (): void => { clearTimeout(hoverTimer.current); setHover(false) }
    window.addEventListener('blur', close)
    document.documentElement.addEventListener('pointerleave', close)
    return () => {
      clearTimeout(hoverTimer.current)
      window.removeEventListener('blur', close)
      document.documentElement.removeEventListener('pointerleave', close)
    }
  }, [setHover])
  const intent = (open: boolean): void => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setHover(open), open ? OPEN_DELAY : CLOSE_DELAY)
  }
  const active = useUiStore((s) => s.activeSection)
  const setSection = useUiStore((s) => s.setSection)
  const aiOpen = useUiStore((s) => s.aiPanelOpen)
  const toggleAi = useUiStore((s) => s.toggleAiPanel)
  const width = useSettings((s) => s.settings.appearance.sidebar.width)
  const navRef = useRef<HTMLElement>(null)
  const preview = useTabPreview(navRef, expanded)
  const downloading = useLibrary((s) => s.downloads.some((d) => d.state === 'progressing'))

  const open = expanded ? width : RAIL_WIDTH
  // Zen: the sidebar is out of sight until the pointer touches the edge strip.
  const hidden = zen && !expanded
  const holdWidth = zen ? (pinned ? width : 0) : pinned ? width : RAIL_WIDTH
  return (
    // This box holds the sidebar's place in the layout. When the sidebar is only opened by the pointer it floats
    // over the page area instead; Viewport then moves the native page view out of its way (a native view would
    // otherwise be drawn on top of it).
    <div
      className="relative shrink-0 transition-[width] duration-200 ease-out"
      style={{ width: holdWidth + 8 }}
      onPointerEnter={zen && hidden ? () => intent(true) : undefined}
    >
    <nav
      ref={navRef}
      aria-label="Primary"
      onPointerEnter={() => intent(true)}
      onPointerLeave={() => intent(false)}
      className={cn(
        'glass absolute bottom-2 top-0 z-30 flex flex-col rounded-xl px-2 pb-2 pt-2 transition-[width,transform] duration-200 ease-out',
        right ? 'right-2' : 'left-2',
        hidden && 'pointer-events-none invisible',
        hidden && (right ? 'translate-x-[130%]' : '-translate-x-[130%]')
      )}
      style={{ width: open }}
    >
      <BrowserMenu />
      <WorkspaceSwitcher />
      <SidebarButton
        icon={Plus}
        label="New tab"
        title="New tab (Ctrl+T)"
        onClick={() => {
          setSection('home')
          void window.nexus.browser.newTab()
        }}
      />
      <div className="mt-1 flex min-h-0 flex-1 flex-col">
        <TabList preview={preview} />
      </div>

      <div className="mt-2 flex shrink-0 flex-col gap-0.5 border-t border-line pt-2">
        {NAV_ITEMS.map((item) => (
          <SidebarButton
            key={item.id}
            icon={item.icon}
            label={item.label}
            active={item.id === 'ai' ? aiOpen && active === 'home' : active === item.id}
            badge={item.id === 'downloads' && downloading}
            title={item.id === 'ai' ? 'AI Assistant (Ctrl+Shift+A)' : undefined}
            onClick={() => (item.id === 'ai' ? toggleAi() : setSection(item.id))}
          />
        ))}
      </div>
      <TabPreviewCard preview={preview.state} />
    </nav>
    </div>
  )
}