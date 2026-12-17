import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Eraser, RefreshCw, Sparkles, Square, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { btnGhost, btnPrimary } from '@/lib/ui'
import { useAiStore, type ChatItem, type ContextChoice } from '@/stores/aiStore'
import { useBrowserStore } from '@/stores/browserStore'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { Favicon } from '@/components/Common/Favicon'
import { QUICK_ACTIONS, MAX_COMPARE_TABS, MAX_QUESTION_CHARS } from '../../../shared/ai'
import { isWebUrl } from '../../../shared/url'
import { MessageText } from './MessageText'

const CONTEXT_CHOICES: ReadonlyArray<{ value: ContextChoice; label: string; title: string }> = [
  { value: 'page', label: 'This page', title: 'Answer using the text of the current page' },
  { value: 'selection', label: 'Selection', title: 'Answer using the text you selected on the page' },
  { value: 'tabs', label: 'Compare tabs', title: 'Answer using several open tabs' },
  { value: 'none', label: 'No page', title: 'Just chat; the page is not read' }
]

function StatusDot({ state }: { state: string | undefined }) {
  const color = state === 'ready' ? 'bg-accent' : state === undefined ? 'bg-fg/20' : 'bg-warn'
  return <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', color)} />
}

function SetupCard() {
  const status = useAiStore((s) => s.status)
  const loading = useAiStore((s) => s.statusLoading)
  const refresh = useAiStore((s) => s.refreshStatus)
  const updateAi = useSettings((s) => s.updateAi)
  const setSection = useUiStore((s) => s.setSection)
  if (!status || status.state === 'ready') return null

  return (
    <div role="status" className="mx-3 mt-3 rounded-lg border border-line bg-bg2 p-3">
      <p className="text-fg">{status.state === 'disabled' ? 'The assistant is off' : status.state === 'not-running' ? 'Ollama is not running' : status.state === 'no-model' ? 'No model installed yet' : 'Model not installed'}</p>
      <p className="mt-1 select-text text-[12px] leading-relaxed text-muted">{status.message}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {status.state === 'disabled' ? (
          <button type="button" className={btnPrimary} onClick={() => { updateAi((a) => ({ ...a, enabled: true })); setTimeout(() => void refresh(), 400) }}>Turn on</button>
        ) : (
          <button type="button" className={btnPrimary} disabled={loading} onClick={() => void refresh()}>{loading ? 'Checking…' : 'Check again'}</button>
        )}
        <button type="button" className={btnGhost} onClick={() => setSection('settings')}>AI settings</button>
      </div>
    </div>
  )
}

function TabPicker() {
  const snapshot = useBrowserStore((s) => s.snapshot)
  const picked = useAiStore((s) => s.tabIds)
  const toggle = useAiStore((s) => s.toggleTab)
  const tabs = useMemo(
    () => (snapshot?.tabs ?? []).filter((t) => t.workspaceId === snapshot?.activeWorkspaceId && isWebUrl(t.url) && !t.error),
    [snapshot]
  )
  if (tabs.length === 0) return <p className="px-3 pb-2 text-[12px] text-muted">No open pages to compare.</p>
  return (
    <ul aria-label={`Choose up to ${MAX_COMPARE_TABS} tabs`} className="mx-3 mb-2 max-h-36 overflow-y-auto rounded-lg border border-line bg-bg2/60 p-1">
      {tabs.map((t) => {
        const on = picked.includes(t.id)
        const full = !on && picked.length >= MAX_COMPARE_TABS
        return (
          <li key={t.id}>
            <label className={cn('flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-fg/[0.05]', full && 'cursor-default opacity-45')}>
              <input type="checkbox" checked={on} disabled={full} onChange={() => toggle(t.id)} className="accent-[var(--color-accent)]" />
              <Favicon key={t.faviconUrl} url={t.faviconUrl} />
              <span className="min-w-0 flex-1 truncate">{t.title || t.url}</span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

function Bubble({ item }: { item: ChatItem }) {
  if (item.role === 'user') {
    return (
      <div className="ml-8 self-end rounded-xl rounded-br-sm bg-accent/15 px-3 py-2">
        <p className="select-text whitespace-pre-wrap break-words">{item.content}</p>
        {item.contextLabel && <p className="mt-1 truncate text-[11px] text-muted">{item.contextLabel}</p>}
      </div>
    )
  }
  return (
    <div className="mr-4 self-start">
      {item.note && <p className="mb-1 text-[11px] text-muted">{item.note}</p>}
      {item.content !== '' && <MessageText text={item.content} />}
      {item.pending && item.content === '' && <p className="text-muted">Thinking…</p>}
      {item.pending && item.content !== '' && <span aria-hidden className="inline-block h-3 w-1.5 animate-pulse rounded-sm bg-accent align-middle" />}
      {item.stopped && <p className="mt-1 text-[11px] text-muted">Stopped.</p>}
      {item.error && <p role="alert" className="mt-1 select-text rounded-md bg-danger/10 px-2.5 py-1.5 text-danger">{item.error}</p>}
    </div>
  )
}

export function AiPanel() {
  const items = useAiStore((s) => s.items)
  const status = useAiStore((s) => s.status)
  const busy = useAiStore((s) => s.activeRequest !== null)
  const context = useAiStore((s) => s.context)
  const tabIds = useAiStore((s) => s.tabIds)
  const { setContext, ask, askQuickAction, cancel, clear, refreshStatus } = useAiStore.getState()
  const close = useUiStore((s) => s.closeAiPanel)
  const sendPages = useSettings((s) => s.settings.ai.sendPageContent)
  const activeUrl = useBrowserStore((s) => s.snapshot?.tabs.find((t) => t.id === s.snapshot?.activeTabId)?.url ?? '')
  const [draft, setDraft] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const stick = useRef(true)

  const canReadPage = sendPages && isWebUrl(activeUrl)
  const ready = status?.state === 'ready'

  useEffect(() => { void refreshStatus(); input.current?.focus() }, [refreshStatus])

  // Keep the newest text in view unless the reader has scrolled up.
  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [items])

  const effective: ContextChoice = sendPages ? context : 'none'
  const needsTabs = effective === 'tabs' && tabIds.length === 0
  const canSend = ready && !busy && draft.trim() !== '' && !needsTabs

  const submit = (): void => {
    if (!canSend) return
    ask(draft)
    setDraft('')
    stick.current = true
  }

  return (
    <aside aria-label="AI assistant" className="flex w-[380px] shrink-0 flex-col border-l border-line bg-bg1">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
        <Sparkles size={15} strokeWidth={1.75} className="text-accent" />
        <h2 className="font-medium">Assistant</h2>
        <StatusDot state={status?.state} />
        <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{ready ? status?.model : ''}</span>
        {confirmClear ? (
          <>
            <button type="button" className="rounded-md px-2 py-1 text-danger hover:bg-fg/[0.06]" onClick={() => { setConfirmClear(false); void clear() }}>Clear chat</button>
            <button type="button" className="rounded-md px-2 py-1 text-muted hover:bg-fg/[0.06]" onClick={() => setConfirmClear(false)}>Keep</button>
          </>
        ) : (
          <>
            <button type="button" aria-label="Clear conversation" title="Clear conversation" disabled={items.length === 0} onClick={() => setConfirmClear(true)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-fg/[0.06] hover:text-fg disabled:opacity-30">
              <Eraser size={15} strokeWidth={1.75} />
            </button>
            <button type="button" aria-label="Refresh status" title="Check Ollama again" onClick={() => void refreshStatus()} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-fg/[0.06] hover:text-fg">
              <RefreshCw size={14} strokeWidth={1.75} />
            </button>
            <button type="button" aria-label="Close assistant" title="Close (Ctrl+Shift+A)" onClick={close} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-fg/[0.06] hover:text-fg">
              <X size={15} strokeWidth={1.75} />
            </button>
          </>
        )}
      </header>

      <SetupCard />

      <div
        ref={scroller}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40 }}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3"
      >
        {items.length === 0 ? (
          <div className="my-auto text-center">
            <Sparkles size={22} strokeWidth={1.5} className="mx-auto text-accent" />
            <p className="mt-2 text-fg">Ask about this page</p>
            <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-relaxed text-muted">
              A model on this computer reads the page you are on. Nothing leaves your machine, and NEXUS works fine without it.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {QUICK_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={!ready || busy || !canReadPage}
                  onClick={() => askQuickAction(a.id)}
                  title={a.context === 'selection' ? 'Select some text on the page first' : a.prompt}
                  className="rounded-full border border-line bg-bg2 px-3 py-1 text-muted transition-colors hover:text-fg disabled:opacity-40"
                >
                  {a.label}
                </button>
              ))}
            </div>
            {!sendPages && <p className="mt-3 text-[12px] text-warn">Reading pages is off in Settings, so only plain chat works.</p>}
            {sendPages && !canReadPage && <p className="mt-3 text-[12px] text-muted">Open a web page to use the page actions.</p>}
          </div>
        ) : (
          items.map((item) => <Bubble key={item.id} item={item} />)
        )}
      </div>

      {sendPages && items.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-1.5 px-3 pb-2">
          {QUICK_ACTIONS.filter((a) => a.id !== 'docs').map((a) => (
            <button key={a.id} type="button" disabled={!ready || busy || !canReadPage} onClick={() => askQuickAction(a.id)} className="rounded-full border border-line px-2.5 py-0.5 text-[12px] text-muted hover:text-fg disabled:opacity-40">{a.label}</button>
          ))}
        </div>
      )}

      {effective === 'tabs' && <TabPicker />}

      <div className="shrink-0 border-t border-line p-3">
        <div role="radiogroup" aria-label="What the assistant reads" className="mb-2 flex flex-wrap gap-1">
          {CONTEXT_CHOICES.map((c) => {
            const on = effective === c.value
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                title={c.title}
                disabled={!sendPages && c.value !== 'none'}
                onClick={() => setContext(c.value)}
                className={cn('rounded-md px-2 py-0.5 text-[12px] transition-colors disabled:opacity-35', on ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-fg/[0.07] hover:text-fg')}
              >
                {c.label}
              </button>
            )
          })}
        </div>
        <div className="flex items-end gap-2 rounded-xl bg-fg/[0.06] p-1.5 focus-within:ring-1 focus-within:ring-accent/60">
          <textarea
            ref={input}
            value={draft}
            rows={1}
            maxLength={MAX_QUESTION_CHARS}
            aria-label="Message to the assistant"
            placeholder={needsTabs ? 'Tick the tabs to compare above…' : ready ? 'Ask something…' : 'Set up Ollama to start'}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() }
            }}
            className="max-h-32 min-h-[28px] flex-1 resize-none select-text bg-transparent px-2 py-1 text-fg outline-none placeholder:text-muted"
            style={{ fieldSizing: 'content' } as React.CSSProperties}
          />
          {busy ? (
            <button type="button" aria-label="Stop" title="Stop" onClick={cancel} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-fg/[0.12] text-fg hover:bg-fg/[0.18]">
              <Square size={13} fill="currentColor" />
            </button>
          ) : (
            <button type="button" aria-label="Send" title="Send (Enter)" disabled={!canSend} onClick={submit} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-30">
              <ArrowUp size={16} strokeWidth={2.25} />
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-muted">Answers come from a small local model and can be wrong. Check anything important.</p>
      </div>
    </aside>
  )
}
