import { useMemo, useState } from 'react'
import { FolderPlus, Pencil, Search, Trash2, X } from 'lucide-react'
import { PageShell } from '@/components/Common/PageShell'
import { cn } from '@/lib/cn'
import { hostOf } from '@/lib/format'
import { openUrl } from '@/lib/open'
import { btnDanger, btnGhost, inputCls } from '@/lib/ui'
import { useLibrary } from '@/stores/libraryStore'

type Filter = 'all' | 'unfiled' | string

export function BookmarksPage() {
  const { folders, bookmarks } = useLibrary((s) => s.bookmarks)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [newFolder, setNewFolder] = useState('')
  const [addingFolder, setAddingFolder] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [confirmFolderId, setConfirmFolderId] = useState<string | null>(null)
  const api = window.nexus.bookmarks

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return bookmarks.filter((b) => {
      if (filter === 'unfiled' && b.folderId !== null) return false
      if (filter !== 'all' && filter !== 'unfiled' && b.folderId !== filter) return false
      return !term || b.title.toLowerCase().includes(term) || b.url.toLowerCase().includes(term)
    })
  }, [bookmarks, filter, search])

  const count = (f: Filter): number =>
    f === 'all' ? bookmarks.length : bookmarks.filter((b) => (f === 'unfiled' ? b.folderId === null : b.folderId === f)).length

  const FilterButton = ({ id, label }: { id: Filter; label: string }) => (
    <button
      type="button"
      onClick={() => setFilter(id)}
      aria-current={filter === id ? 'true' : undefined}
      className={cn('flex flex-1 items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors', filter === id ? 'bg-fg/[0.08] text-fg' : 'text-muted hover:bg-fg/[0.05] hover:text-fg')}
    >
      <span className="truncate">{label}</span>
      <span className="text-[12px]">{count(id)}</span>
    </button>
  )

  const submitFolder = (): void => {
    if (newFolder.trim()) void api.createFolder(newFolder.trim())
    setNewFolder('')
    setAddingFolder(false)
  }

  return (
    <PageShell title="Bookmarks" subtitle="Press Ctrl+D on any page to bookmark it.">
      <div className="flex gap-6">
        <aside className="w-48 shrink-0">
          <div className="flex flex-col gap-0.5">
            <FilterButton id="all" label="All bookmarks" />
            <FilterButton id="unfiled" label="Unfiled" />
            {folders.map((f) => (
              <div key={f.id} className="group flex items-center gap-0.5">
                {renamingId === f.id ? (
                  <input
                    autoFocus
                    defaultValue={f.name}
                    maxLength={60}
                    aria-label="Folder name"
                    onBlur={(e) => {
                      const v = e.target.value.trim()
                      if (v && v !== f.name) void api.renameFolder(f.id, v)
                      setRenamingId(null)
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenamingId(null) }}
                    className={cn(inputCls, 'h-8')}
                  />
                ) : (
                  <>
                    <FilterButton id={f.id} label={f.name} />
                    <button type="button" aria-label={`Rename ${f.name}`} title="Rename folder" onClick={() => setRenamingId(f.id)} className="grid h-7 w-6 place-items-center rounded text-muted opacity-0 hover:text-fg focus-visible:opacity-100 group-hover:opacity-100">
                      <Pencil size={12} strokeWidth={1.75} />
                    </button>
                    <button type="button" aria-label={`Delete ${f.name}`} title="Delete folder" onClick={() => setConfirmFolderId(f.id)} className="grid h-7 w-6 place-items-center rounded text-muted opacity-0 hover:text-fg focus-visible:opacity-100 group-hover:opacity-100">
                      <Trash2 size={12} strokeWidth={1.75} />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          {confirmFolderId && (
            <div role="alertdialog" className="mt-3 rounded-lg bg-fg/[0.06] p-3">
              <p className="text-[12px] text-muted">Delete this folder? Its bookmarks are kept and move to Unfiled.</p>
              <div className="mt-2 flex gap-1">
                <button type="button" className={btnDanger} onClick={() => { void api.removeFolder(confirmFolderId); if (filter === confirmFolderId) setFilter('all'); setConfirmFolderId(null) }}>Delete</button>
                <button type="button" className={btnGhost} onClick={() => setConfirmFolderId(null)}>Cancel</button>
              </div>
            </div>
          )}

          <div className="mt-3">
            {addingFolder ? (
              <input
                autoFocus
                value={newFolder}
                maxLength={60}
                placeholder="Folder name"
                onChange={(e) => setNewFolder(e.target.value)}
                onBlur={submitFolder}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setNewFolder(''); setAddingFolder(false) } }}
                className={cn(inputCls, 'h-8')}
              />
            ) : (
              <button type="button" onClick={() => setAddingFolder(true)} className={cn(btnGhost, 'flex w-full items-center gap-2')}>
                <FolderPlus size={14} strokeWidth={1.75} /> New folder
              </button>
            )}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="relative mb-3">
            <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="text" value={search} placeholder="Search bookmarks" aria-label="Search bookmarks" onChange={(e) => setSearch(e.target.value)} className={cn(inputCls, 'pl-9')} />
          </div>

          {visible.length === 0 ? (
            <p className="py-12 text-center text-muted">{bookmarks.length === 0 ? 'No bookmarks yet.' : 'Nothing matches.'}</p>
          ) : (
            <ul className="flex flex-col">
              {visible.map((b) => (
                <li key={b.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-fg/[0.05]">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/20 font-display text-[13px] font-semibold text-accent">
                    {(hostOf(b.url).charAt(0) || '?').toUpperCase()}
                  </span>
                  <button type="button" title={b.url} onClick={() => openUrl(b.url)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-fg">{b.title}</span>
                    <span className="block truncate text-[12px] text-muted">{hostOf(b.url)}</span>
                  </button>
                  <select
                    aria-label={`Folder for ${b.title}`}
                    value={b.folderId ?? ''}
                    onChange={(e) => void api.update(b.id, { folderId: e.target.value === '' ? null : e.target.value })}
                    className="max-w-[9rem] rounded-md bg-fg/[0.06] px-2 py-1 text-[12px] text-muted outline-none focus:ring-1 focus:ring-accent/60"
                  >
                    <option value="">Unfiled</option>
                    {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                  <button type="button" aria-label={`Remove bookmark ${b.title}`} title="Remove bookmark" onClick={() => void api.remove(b.id)} className="grid h-7 w-7 place-items-center rounded-md text-muted opacity-0 hover:bg-fg/[0.08] hover:text-fg focus-visible:opacity-100 group-hover:opacity-100">
                    <X size={14} strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </PageShell>
  )
}
