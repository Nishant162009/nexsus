import { useMemo, useRef } from 'react'
import { ChevronDown, ChevronRight, Columns2, LoaderCircle, Search, X } from 'lucide-react'
import { Favicon } from '@/components/Common/Favicon'
import { cn } from '@/lib/cn'
import { useBrowserStore, useGroups, useSplit, useTabs } from '@/stores/browserStore'
import { useUiStore } from '@/stores/uiStore'
import { buildTabList } from '../../../shared/tablayout'
import { GROUP_COLOR_HEX, type TabGroup, type TabState } from '../../../shared/tabs'
import type { PreviewHandlers } from './TabPreview'

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

function TabIcon({ tab }: { tab: TabState }) {
  return (
    <span className="grid h-4 w-4 shrink-0 place-items-center">
      {tab.isLoading ? (
        <LoaderCircle size={15} strokeWidth={1.75} className="animate-spin text-accent" />
      ) : tab.url === '' ? (
        <Search size={15} strokeWidth={1.75} />
      ) : (
        <Favicon key={tab.faviconUrl ?? 'none'} url={tab.faviconUrl} />
      )}
    </span>
  )
}

interface ItemProps {
  tab: TabState
  active: boolean
  inSplit: boolean
  expanded: boolean
  preview: PreviewHandlers
}

function openMenu(tab: TabState): void {
  void window.nexus.browser.showTabMenu(tab.id)
}

function activate(tab: TabState): void {
  useUiStore.getState().setSection('home')
  void window.nexus.browser.activateTab(tab.id)
}

function PinnedTile({ tab, active, inSplit, preview }: ItemProps) {
  const title = tab.title || 'New tab'
  return (
    <button
      type="button"
      title={tab.url ? `${title}\n${tab.url}` : title}
      aria-label={`${title} (pinned)`}
      aria-current={active ? 'true' : undefined}
      onClick={() => { preview.hide(); activate(tab) }}
      onContextMenu={(e) => { e.preventDefault(); preview.hide(); openMenu(tab) }}
      onMouseEnter={(e) => preview.show(tab, e.currentTarget)}
      onMouseLeave={preview.hide}
      className={cn(
        'grid h-9 place-items-center rounded-lg transition-colors',
        active ? 'bg-fg/[0.1] text-fg' : 'text-muted hover:bg-fg/[0.06] hover:text-fg',
        inSplit && !active && 'ring-1 ring-accent/50'
      )}
    >
      <TabIcon tab={tab} />
    </button>
  )
}

function TabItem({ tab, active, inSplit, expanded, preview }: ItemProps) {
  const browser = window.nexus.browser
  const title = tab.title || 'New tab'

  return (
    <div
      onMouseDown={(e) => { if (e.button === 1) e.preventDefault() }}
      onAuxClick={(e) => {
        if (e.button === 1) {
          e.preventDefault()
          void browser.closeTab(tab.id)
        }
      }}
      onContextMenu={(e) => { e.preventDefault(); preview.hide(); openMenu(tab) }}
      onMouseEnter={(e) => preview.show(tab, e.currentTarget)}
      onMouseLeave={preview.hide}
      className={cn(
        'group relative h-[calc(var(--row-h)_-_4px)] shrink-0 rounded-lg transition-colors',
        active ? 'bg-fg/[0.07] text-fg' : 'text-muted hover:bg-fg/[0.04] hover:text-fg',
        inSplit && !active && 'ring-1 ring-accent/40'
      )}
    >
      <button
        type="button"
        title={tab.url ? `${title}\n${tab.url}` : title}
        aria-current={active ? 'true' : undefined}
        onClick={() => { preview.hide(); activate(tab) }}
        className={cn('flex h-full w-full items-center gap-3 overflow-hidden rounded-lg pl-[13px]', expanded ? 'pr-8' : 'pr-[13px]')}
      >
        <TabIcon tab={tab} />
        <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">{title}</span>
        {inSplit && expanded && <Columns2 size={12} strokeWidth={1.75} className="shrink-0 text-accent" aria-label="Shown in split view" />}
      </button>
      {expanded && (
        <button
          type="button"
          aria-label={`Close tab: ${title}`}
          title="Close tab (Ctrl+W)"
          onClick={(e) => {
            e.stopPropagation()
            preview.hide()
            void browser.closeTab(tab.id)
          }}
          className={cn(
            'absolute right-1 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-fg/[0.08] hover:text-fg',
            active ? 'opacity-100' : 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100'
          )}
        >
          <X size={13} strokeWidth={1.75} />
        </button>
      )}
    </div>
  )
}

function GroupHeader({ group, count, expanded }: { group: TabGroup; count: number; expanded: boolean }) {
  const browser = window.nexus.browser
  const renaming = useUiStore((s) => s.renamingGroupId === group.id)
  const setRenaming = useUiStore((s) => s.setRenamingGroup)
  const cancelled = useRef(false)
  const label = group.name || `${capitalise(group.color)} group`
  const Chevron = group.collapsed ? ChevronRight : ChevronDown

  return (
    <div
      onContextMenu={(e) => { e.preventDefault(); void browser.showGroupMenu(group.id) }}
      className="flex h-7 shrink-0 items-center rounded-lg px-[13px] text-muted hover:bg-fg/[0.04] hover:text-fg"
    >
      {renaming && expanded ? (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: GROUP_COLOR_HEX[group.color] }} />
          <input
            autoFocus
            defaultValue={group.name}
            placeholder={label}
            maxLength={40}
            aria-label="Group name"
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => {
              if (!cancelled.current) void browser.renameGroup(group.id, e.currentTarget.value)
              cancelled.current = false
              setRenaming(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') {
                cancelled.current = true
                e.currentTarget.blur()
              }
            }}
            className="min-w-0 flex-1 select-text rounded bg-fg/[0.08] px-1.5 py-0.5 text-[12px] text-fg outline-none focus:ring-1 focus:ring-accent/60"
          />
        </div>
      ) : (
        <button
          type="button"
          title={`${label}. Double-click to rename.`}
          aria-expanded={!group.collapsed}
          onClick={() => void browser.toggleGroup(group.id)}
          onDoubleClick={() => setRenaming(group.id)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: GROUP_COLOR_HEX[group.color] }} />
          {expanded && (
            <>
              <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{label}</span>
              {group.collapsed && <span className="text-[11px]">{count}</span>}
              <Chevron size={13} strokeWidth={1.75} className="shrink-0" />
            </>
          )}
        </button>
      )}
    </div>
  )
}

export function TabList({ preview }: { preview: PreviewHandlers }) {
  const allTabs = useTabs()
  const allGroups = useGroups()
  const workspaceId = useBrowserStore((s) => s.snapshot?.activeWorkspaceId)
  const activeId = useBrowserStore((s) => s.snapshot?.activeTabId ?? null)
  const split = useSplit()
  const expanded = useUiStore((s) => s.sidebarExpanded)

  const items = useMemo(
    () => buildTabList(allTabs.filter((t) => t.workspaceId === workspaceId), allGroups.filter((g) => g.workspaceId === workspaceId)),
    [allTabs, allGroups, workspaceId]
  )
  const inSplit = (id: string): boolean => split !== null && (split.leftTabId === id || split.rightTabId === id)

  return (
    <div
      role="list"
      aria-label="Open tabs"
      onScroll={preview.hide}
      className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden"
    >
      {items.map((item) => {
        if (item.kind === 'pinned') {
          return (
            <div key="pinned" className={cn('mb-1 grid shrink-0 gap-1', expanded ? 'grid-cols-4' : 'grid-cols-1')}>
              {item.tabs.map((tab) => (
                <PinnedTile key={tab.id} tab={tab} active={tab.id === activeId} inSplit={inSplit(tab.id)} expanded={expanded} preview={preview} />
              ))}
            </div>
          )
        }
        if (item.kind === 'group') {
          const visible = item.group.collapsed ? item.tabs.filter((t) => t.id === activeId) : item.tabs
          return (
            <div key={item.group.id} className="flex flex-col gap-0.5">
              <GroupHeader group={item.group} count={item.tabs.length} expanded={expanded} />
              {visible.length > 0 && (
                <div className="ml-2.5 flex flex-col gap-0.5 border-l-2 pl-1" style={{ borderLeftColor: GROUP_COLOR_HEX[item.group.color] }}>
                  {visible.map((tab) => (
                    <TabItem key={tab.id} tab={tab} active={tab.id === activeId} inSplit={inSplit(tab.id)} expanded={expanded} preview={preview} />
                  ))}
                </div>
              )}
            </div>
          )
        }
        return <TabItem key={item.tab.id} tab={item.tab} active={item.tab.id === activeId} inSplit={inSplit(item.tab.id)} expanded={expanded} preview={preview} />
      })}
    </div>
  )
}
