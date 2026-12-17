import { EyeOff, Plus } from 'lucide-react'
import type { Workspace } from '../../../shared/tabs'
import { WorkspaceAvatar } from '@/components/Common/WorkspaceAvatar'
import { useBrowserStore } from '@/stores/browserStore'
import { useUiStore } from '@/stores/uiStore'

const NO_WORKSPACES: Workspace[] = []

export function WorkspaceSwitcher() {
  const workspaces = useBrowserStore((s) => s.snapshot?.workspaces ?? NO_WORKSPACES)
  const activeId = useBrowserStore((s) => s.snapshot?.activeWorkspaceId)
  const expanded = useUiStore((s) => s.sidebarExpanded)
  const setSection = useUiStore((s) => s.setSection)
  const active = workspaces.find((w) => w.id === activeId)

  return (
    <div className="mb-2 shrink-0">
      <div className="flex flex-wrap items-center gap-1.5 px-1.5">
        {workspaces.map((w, i) => (
          <button
            key={w.id}
            type="button"
            title={`${w.name}${i < 9 ? ` (Ctrl+Alt+${i + 1})` : ''}`}
            aria-pressed={w.id === activeId}
            onClick={() => {
              setSection('home')
              void window.nexus.browser.selectWorkspace(w.id)
            }}
            className="rounded-lg ring-accent/70 transition-shadow aria-pressed:ring-2"
          >
            <WorkspaceAvatar workspace={w} active={w.id === activeId} />
          </button>
        ))}
        {!workspaces.some((w) => w.private) && (
          <button
            type="button"
            title="Open a private workspace (Ctrl+Shift+N)"
            aria-label="Open a private workspace"
            onClick={() => {
              setSection('home')
              void window.nexus.browser.openPrivateWorkspace()
            }}
            className="grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/[0.07] hover:text-fg"
          >
            <EyeOff size={14} strokeWidth={1.75} />
          </button>
        )}
        <button
          type="button"
          title="Manage workspaces"
          aria-label="Manage workspaces"
          onClick={() => setSection('workspaces')}
          className="grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/[0.07] hover:text-fg"
        >
          <Plus size={14} strokeWidth={1.75} />
        </button>
      </div>
      {expanded && active && <p className="mt-2 truncate px-3 text-[12px] text-muted">{active.name}</p>}
    </div>
  )
}
