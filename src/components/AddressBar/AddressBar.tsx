import { useEffect, useRef, useState } from 'react'
import { Lock, Search, Star, TriangleAlert } from 'lucide-react'
import { useActiveTab } from '@/stores/browserStore'
import { useLibrary } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import { AdBlockButton } from './AdBlockButton'
import { ForgetSiteButton } from './ForgetSiteButton'

function displayValue(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

export function AddressBar() {
  const tab = useActiveTab()
  const focusToken = useUiStore((s) => s.addressFocusToken)
  const inputRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const url = tab?.url ?? ''
  const isHttps = url.startsWith('https://')
  const isHttp = url.startsWith('http://')
  const bookmarked = useLibrary((s) => url !== '' && s.bookmarks.bookmarks.some((b) => b.url === url))
  const canBookmark = url !== '' && !tab?.error

  useEffect(() => {
    if (focusToken === 0) return
    const el = inputRef.current
    if (!el) return
    el.focus()
    requestAnimationFrame(() => el.select())
  }, [focusToken])

  const submit = (el: HTMLInputElement): void => {
    if (draft.trim()) void window.nexus.browser.navigate(draft)
    setEditing(false)
    el.blur()
  }

  return (
    <div className="app-no-drag mx-auto flex h-8 w-full max-w-xl items-center gap-2 rounded-lg glass-soft px-3 text-muted focus-within:bg-fg/[0.07] focus-within:ring-1 focus-within:ring-accent/60">
      {isHttp ? (
        <TriangleAlert size={14} strokeWidth={1.75} className="shrink-0 text-warn" aria-label="Not secure" />
      ) : isHttps ? (
        <Lock size={13} strokeWidth={1.75} className="shrink-0" aria-label="Secure connection" />
      ) : (
        <Search size={14} strokeWidth={1.75} className="shrink-0" />
      )}
      <input
        ref={inputRef}
        type="text"
        spellCheck={false}
        autoComplete="off"
        aria-label="Address bar"
        placeholder="Search or enter address"
        value={editing ? draft : displayValue(url)}
        onFocus={(e) => {
          const el = e.currentTarget
          setDraft(url)
          setEditing(true)
          requestAnimationFrame(() => el.select())
        }}
        onBlur={() => setEditing(false)}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit(e.currentTarget)
          else if (e.key === 'Escape') {
            setEditing(false)
            e.currentTarget.blur()
          }
        }}
        className="min-w-0 flex-1 select-text bg-transparent text-fg outline-none placeholder:text-muted"
      />
      {isHttp && !editing && <span className="shrink-0 text-[12px] text-warn">Not secure</span>}
      <AdBlockButton url={url} blocked={tab?.blocked ?? 0} />
      <ForgetSiteButton url={url} />
      <button
        type="button"
        disabled={!canBookmark}
        aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'}
        aria-pressed={bookmarked}
        title={bookmarked ? 'Remove bookmark (Ctrl+D)' : 'Bookmark this page (Ctrl+D)'}
        onClick={() => void window.nexus.bookmarks.toggleCurrent()}
        className="grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors hover:bg-fg/[0.08] hover:text-fg disabled:opacity-30"
      >
        <Star size={14} strokeWidth={1.75} fill={bookmarked ? 'currentColor' : 'none'} className={bookmarked ? 'text-accent' : ''} />
      </button>
    </div>
  )
}
