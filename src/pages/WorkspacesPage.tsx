import { useState } from 'react'
import { ChevronDown, ChevronUp, EyeOff, Palette, Trash2 } from 'lucide-react'
import { PageShell } from '@/components/Common/PageShell'
import { Toggle } from '@/components/Common/Toggle'
import { WorkspaceAvatar } from '@/components/Common/WorkspaceAvatar'
import { cn } from '@/lib/cn'
import { btnDanger, btnGhost, btnPrimary, card, inputCls } from '@/lib/ui'
import { useBrowserStore } from '@/stores/browserStore'
import { useUiStore } from '@/stores/uiStore'
import { cleanWorkspaceIcon, WORKSPACE_COLORS } from '../../shared/tabs'

const ICON_SUGGESTIONS = ['🏠', '💼', '📚', '🎮', '🛒', '🎧', '💡', '🧪', '✈️', '💬']

export function WorkspacesPage() {
  const snapshot = useBrowserStore((s) => s.snapshot)
  const setSection = useUiStore((s) => s.setSection)
  const [name, setName] = useState('')
  const [isolated, setIsolated] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const api = window.nexus.browser

  if (!snapshot) return null
  const { workspaces, activeWorkspaceId, tabs } = snapshot

  const create = (): void => {
    if (!name.trim()) return
    void api.createWorkspace(name.trim(), isolated)
    setName('')
    setIsolated(false)
    setSection('home')
  }

  return (
    <PageShell title="Workspaces" subtitle="Keep different parts of your life in separate sets of tabs. Bookmarks and history are shared.">
      <button type="button" onClick={() => { void api.openPrivateWorkspace(); setSection('home') }} className={cn(btnGhost, 'mb-3 flex items-center gap-2')}>
        <EyeOff size={14} strokeWidth={1.75} />
        {workspaces.some((w) => w.private) ? 'Go to the private workspace' : 'Open a private workspace'}
      </button>
      <ul className="flex flex-col gap-2">
        {workspaces.map((w, index) => {
          const count = tabs.filter((t) => t.workspaceId === w.id).length
          const active = w.id === activeWorkspaceId
          return (
            <li key={w.id} className={cn(card, 'p-3', active && 'ring-1 ring-accent/50')}>
              <div className="flex items-center gap-3">
              {!w.private && <div className="flex flex-col">
                <button type="button" aria-label={`Move ${w.name} up`} disabled={index === 0} onClick={() => void api.moveWorkspace(w.id, -1)} className="grid h-4 w-6 place-items-center text-muted hover:text-fg disabled:opacity-25"><ChevronUp size={14} /></button>
                <button type="button" aria-label={`Move ${w.name} down`} disabled={index === workspaces.length - 1} onClick={() => void api.moveWorkspace(w.id, 1)} className="grid h-4 w-6 place-items-center text-muted hover:text-fg disabled:opacity-25"><ChevronDown size={14} /></button>
              </div>}
              <WorkspaceAvatar workspace={w} active={active} size={36} />
              <div className="min-w-0 flex-1">
                {w.private ? <p className="px-1 font-medium">Private</p> : <input
                  key={`${w.id}:${w.name}`}
                  defaultValue={w.name}
                  maxLength={40}
                  aria-label={`Name of workspace ${w.name}`}
                  spellCheck={false}
                  onBlur={(e) => {
                    const value = e.target.value.trim()
                    if (value && value !== w.name) void api.renameWorkspace(w.id, value)
                    else e.target.value = w.name
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                  className="w-full select-text rounded bg-transparent px-1 py-0.5 font-medium text-fg outline-none focus:bg-fg/[0.06] focus:ring-1 focus:ring-accent/60"
                />}
                <p className="px-1 text-[12px] text-muted">
                  {count} {count === 1 ? 'tab' : 'tabs'} · {w.private ? 'Memory only: no history, nothing saved, gone when closed' : w.isolated ? 'Separate logins and cookies' : 'Shares logins with other workspaces'}
                </p>
              </div>
              {confirmId === w.id ? (
                <div className="flex items-center gap-1">
                  <span className="mr-1 text-[12px] text-muted">Close its {count} {count === 1 ? 'tab' : 'tabs'}?</span>
                  <button type="button" className={btnDanger} onClick={() => { void api.removeWorkspace(w.id); setConfirmId(null) }}>Delete</button>
                  <button type="button" className={btnGhost} onClick={() => setConfirmId(null)}>Cancel</button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  {!w.private && <button
                    type="button"
                    aria-label={`Customise workspace ${w.name}`}
                    title="Colour and icon"
                    aria-expanded={editingId === w.id}
                    onClick={() => setEditingId(editingId === w.id ? null : w.id)}
                    className="grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/[0.07] hover:text-fg"
                  >
                    <Palette size={14} strokeWidth={1.75} />
                  </button>}
                  <button type="button" disabled={active} className={btnGhost} onClick={() => { void api.selectWorkspace(w.id); setSection('home') }}>
                    {active ? 'Current' : 'Switch'}
                  </button>
                  <button
                    type="button"
                    disabled={!w.private && workspaces.filter((x) => !x.private).length <= 1}
                    aria-label={`Delete workspace ${w.name}`}
                    title={w.private ? 'Close and forget everything' : workspaces.length <= 1 ? 'You need at least one workspace' : 'Delete workspace'}
                    onClick={() => setConfirmId(w.id)}
                    className="grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/[0.07] hover:text-fg disabled:opacity-30"
                  >
                    <Trash2 size={14} strokeWidth={1.75} />
                  </button>
                </div>
              )}
              </div>
              {editingId === w.id && (
                <div className="mt-3 flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-line pt-3">
                  <div>
                    <p className="mb-1.5 text-[12px] text-muted">Colour</p>
                    <div className="flex gap-1.5">
                      <button type="button" aria-label="Use the accent colour" aria-pressed={w.color === ''} onClick={() => void api.updateWorkspace(w.id, { color: '' })} className={cn('h-6 w-6 rounded-full bg-accent', w.color === '' && 'ring-2 ring-fg ring-offset-2 ring-offset-bg1')} />
                      {WORKSPACE_COLORS.map((c) => (
                        <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={w.color === c} onClick={() => void api.updateWorkspace(w.id, { color: c })} style={{ backgroundColor: c }} className={cn('h-6 w-6 rounded-full', w.color === c && 'ring-2 ring-fg ring-offset-2 ring-offset-bg1')} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[12px] text-muted">Icon (an emoji or up to 2 characters)</p>
                    <div className="flex flex-wrap items-center gap-1">
                      <input
                        key={`${w.id}:${w.icon}`}
                        defaultValue={w.icon}
                        aria-label="Workspace icon"
                        placeholder={w.name.charAt(0).toUpperCase()}
                        onBlur={(e) => { const v = cleanWorkspaceIcon(e.target.value); e.target.value = v; if (v !== w.icon) void api.updateWorkspace(w.id, { icon: v }) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                        className="h-8 w-14 select-text rounded-md bg-fg/[0.06] text-center text-fg outline-none focus:ring-1 focus:ring-accent/60"
                      />
                      {ICON_SUGGESTIONS.map((i) => (
                        <button key={i} type="button" aria-label={`Use icon ${i}`} onClick={() => void api.updateWorkspace(w.id, { icon: i })} className="grid h-8 w-8 place-items-center rounded-md hover:bg-fg/[0.08]">{i}</button>
                      ))}
                      {w.icon !== '' && <button type="button" className={btnGhost} onClick={() => void api.updateWorkspace(w.id, { icon: '' })}>Use letter</button>}
                    </div>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <section className={cn(card, 'mt-6 p-4')}>
        <h2 className="mb-3 font-medium">New workspace</h2>
        <input
          type="text"
          value={name}
          maxLength={40}
          placeholder="Name, for example Study"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') create() }}
          className={inputCls}
        />
        <div className="mt-3 flex items-center justify-between gap-4">
          <div>
            <p>Separate logins and cookies</p>
            <p className="text-[12px] text-muted">Sign in to different accounts in this workspace. Cannot be changed later.</p>
          </div>
          <Toggle checked={isolated} onChange={setIsolated} label="Separate logins and cookies" />
        </div>
        <div className="mt-4">
          <button type="button" disabled={!name.trim()} onClick={create} className={btnPrimary}>Create workspace</button>
        </div>
      </section>
    </PageShell>
  )
}
