import { useEffect, useState, type ReactNode } from 'react'
import { Ban, Bot, Globe, Info, Keyboard, LayoutGrid, Palette, Search, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Block, Hero, Row, Section, ToneProvider } from '@/components/Settings/kit'
import { Overview } from '@/components/Settings/Overview'
import { Segmented } from '@/components/Common/Segmented'
import { LayoutPicker, LookPicker } from '@/components/Common/ShellPicker'
import { ThemePicker } from '@/components/Common/ThemePicker'
import { SearchEngineCards } from '@/components/Common/SearchEnginePicker'
import { BrandIcon } from '@/components/Common/BrandIcon'
import { Toggle } from '@/components/Common/Toggle'
import { useLock } from '@/hooks/useLock'
import { LOCK_IDLE_CHOICES } from '../../shared/lock'
import { useUpdates } from '@/hooks/useUpdates'
import { useAppInfo } from '@/hooks/useAppInfo'
import { CONTEXT_SIZE_DEFAULT, normalizeOllamaUrl, type AiStatus } from '../../shared/ai'
import { CLEAR_RANGES, type ClearRange } from '../../shared/library'
import { MAX_CUSTOM_BLOCKS, sanitizeRedirects } from '../../shared/adblock'
import type { ExternalBrowser } from '../../shared/externalBrowsers'
import { COOKIE_MODES, DNS_MODES, DNS_PROVIDERS, MAX_KEEP_SITES, normalizeHost, type CookieMode, type DnsMode } from '../../shared/privacy'
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from '../../shared/settings'
import { isValidSearchTemplate } from '../../shared/search'
import { SHORTCUT_HELP } from '../../shared/shortcuts'
import { btnDanger, btnGhost, btnPrimary, card, inputCls } from '@/lib/ui'
import { cn } from '@/lib/cn'
import { useAiStore } from '@/stores/aiStore'
import { useSettings } from '@/stores/settingsStore'

interface Category { id: string; label: string; icon: LucideIcon; color: string; tagline: string; keywords: string }
const CATEGORIES: Category[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, color: '#a78bfa', tagline: 'Everything that is on, at a glance, plus your most-used switches.', keywords: 'overview home summary quick' },
  { id: 'browsing', label: 'Browsing', icon: Globe, color: '#4aa8ff', tagline: 'Search, startup, downloads and touchpad gestures.', keywords: 'search engine startup restore home downloads folder save touchpad swipe gestures browsers engine chrome edge' },
  { id: 'look', label: 'Look and feel', icon: Palette, color: '#ff6fa8', tagline: 'Colours, layout and the overall style of NEXUS.', keywords: 'theme dark light density sidebar width position animation wallpaper accent layout look floating zen aurora bold sharp' },
  { id: 'privacy', label: 'Privacy and security', icon: ShieldCheck, color: '#34c98a', tagline: 'Lock NEXUS, clear your traces, and control cookies and DNS.', keywords: 'lock fingerprint windows hello history cookies clear cache dns private incognito forget keep sites tracking' },
  { id: 'blocking', label: 'Ads and redirects', icon: Ban, color: '#ff9a3c', tagline: 'Block ads and trackers, and send sites somewhere else.', keywords: 'ad blocker adblock ads trackers block redirect rewrite send site to another old reddit pause allow' },
  { id: 'ai', label: 'AI assistant', icon: Bot, color: '#9a7bff', tagline: 'An optional assistant that runs on your own computer.', keywords: 'ollama model assistant summarise context' },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard, color: '#f2c14e', tagline: 'Keyboard shortcuts that work everywhere in NEXUS.', keywords: 'keyboard keys hotkeys' },
  { id: 'about', label: 'About and updates', icon: Info, color: '#8b97a8', tagline: 'Your version, and how NEXUS keeps itself up to date.', keywords: 'version electron chromium update upgrade release' }
]

const RANGE_LABEL: Record<ClearRange, string> = { hour: 'Last hour', day: 'Last 24 hours', week: 'Last 7 days', all: 'All time' }

export function SettingsPage() {
  const browser = useSettings((s) => s.settings.browser)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const appearance = useSettings((s) => s.settings.appearance)
  const setThemeMode = useSettings((s) => s.setThemeMode)
  const setDensity = useSettings((s) => s.setDensity)
  const setAnimateBackground = useSettings((s) => s.setAnimateBackground)
  const setSidebar = useSettings((s) => s.setSidebar)
  const { info } = useAppInfo()
  const update = useUpdates()
  const lock = useLock()
  const [customDraft, setCustomDraft] = useState(browser.search.customTemplate)
  const [range, setRange] = useState<ClearRange>('day')
  const [confirm, setConfirm] = useState<'history' | 'site' | null>(null)
  const [done, setDone] = useState('')
  const [active, setActive] = useState('overview')
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const matches = (c: Category): boolean => q === '' || `${c.label} ${c.keywords}`.toLowerCase().includes(q)
  const show = (id: string): boolean => (q ? matches(CATEGORIES.find((c) => c.id === id) as Category) : active === id)

  const customError = customDraft !== '' && !isValidSearchTemplate(customDraft)
  const groups = [...new Set(SHORTCUT_HELP.map((s) => s.group))]

  const clearHistory = async (): Promise<void> => {
    await window.nexus.history.clear(range)
    setConfirm(null)
    setDone(`Cleared history: ${RANGE_LABEL[range].toLowerCase()}.`)
  }
  const clearSite = async (): Promise<void> => {
    await window.nexus.data.clearSiteData()
    setConfirm(null)
    setDone('Cleared cookies and cached files. Reload open pages to see the change.')
  }
  const chooseFolder = async (): Promise<void> => {
    const folder = await window.nexus.downloads.chooseFolder()
    if (folder) updateBrowser((b) => ({ ...b, downloads: { ...b.downloads, folder } }))
  }

  const current = CATEGORIES.find((c) => c.id === active) as Category
  const searching = q !== ''

  return (
    <div className="mx-auto flex h-full max-w-6xl gap-6 px-8 pb-4 pt-7">
      <nav aria-label="Settings categories" className="hidden w-60 shrink-0 flex-col sm:flex">
        <h1 className="mb-3 px-2 font-display text-[24px] font-semibold tracking-tight">Settings</h1>
        <label className="relative mb-4">
          <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search settings"
            aria-label="Search settings"
            className="h-10 w-full select-text rounded-xl glass-soft pl-9 pr-3 text-fg outline-none placeholder:text-muted focus:ring-1 focus:ring-accent/60"
          />
        </label>
        <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
          {CATEGORIES.map((c) => {
            const on = searching ? matches(c) : active === c.id
            return (
              <button
                key={c.id}
                type="button"
                aria-current={!searching && active === c.id ? 'page' : undefined}
                onClick={() => { setQuery(''); setActive(c.id) }}
                className={cn(
                  'relative flex items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-all duration-200',
                  on ? 'glass-soft text-fg' : 'text-muted hover:bg-fg/[0.06] hover:text-fg',
                  searching && !on && 'opacity-40'
                )}
              >
                {on && !searching && <span aria-hidden className="absolute -left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full" style={{ background: c.color }} />}
                <span
                  aria-hidden
                  className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-all duration-200', on ? 'text-white shadow-lg' : 'bg-fg/[0.08]')}
                  style={on ? { background: `linear-gradient(135deg, ${c.color}, color-mix(in srgb, ${c.color} 55%, #000))`, boxShadow: `0 6px 16px -6px ${c.color}` } : undefined}
                >
                  <c.icon size={16} strokeWidth={1.9} />
                </span>
                {c.label}
              </button>
            )
          })}
        </div>
      </nav>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-4 pr-1">
        <div className="mb-4 flex gap-2 sm:hidden">
          <label className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="h-9 w-full rounded-xl glass-soft pl-9 pr-3 text-fg outline-none placeholder:text-muted" />
          </label>
        </div>
        <div role="tablist" aria-label="Settings categories" className="mb-4 flex gap-1.5 overflow-x-auto sm:hidden">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" onClick={() => { setQuery(''); setActive(c.id) }} className={cn('shrink-0 rounded-full px-3.5 py-1.5', active === c.id ? 'bg-accent text-accent-fg' : 'glass-soft text-muted')}>{c.label}</button>
          ))}
        </div>

        {searching && !CATEGORIES.some(matches) && <p className="py-10 text-center text-muted">Nothing matches "{query}".</p>}

        <ToneProvider value={{ color: current.color, icon: current.icon }}>
          {!searching && <Hero key={`hero-${current.id}`} title={current.label} text={current.tagline} />}
          <div key={`body-${current.id}${searching ? query : ""}`} className="settings-stack">
          {show('overview') && <Overview go={(id) => { setQuery(''); setActive(id) }} />}

          {show('browsing') && (
            <>
      <Section title="Search engine" description="Used when you type something that is not a web address.">
        <SearchEngineCards />
        <div className="mt-2">
          <input
            type="text"
            value={customDraft}
            spellCheck={false}
            placeholder="https://example.com/search?q=%s"
            aria-label="Custom search address"
            onChange={(e) => {
              const value = e.target.value
              setCustomDraft(value)
              if (isValidSearchTemplate(value)) updateBrowser((b) => ({ ...b, search: { engineId: 'custom', customTemplate: value } }))
            }}
            className={inputCls}
          />
          <p className={cn('mt-1 text-[12px]', customError ? 'text-danger' : 'text-muted')}>
            {customError ? 'Use an https address that contains %s where the search words go.' : 'Optional. Use %s where the search words go.'}
          </p>
        </div>
      </Section>

      <Section title="Touchpad gestures" description="Two fingers on the touchpad.">
        <Row label="Swipe sideways to go back and forward" hint="Swipe two fingers right to go back, left to go forward. Pages that scroll sideways on their own are left alone.">
          <Toggle label="Swipe to go back and forward" checked={browser.swipe.enabled} onChange={(enabled) => updateBrowser((b) => ({ ...b, swipe: { ...b.swipe, enabled } }))} />
        </Row>
        <Row label="Reverse the direction" hint="Turn this on if back and forward feel swapped on your laptop (it depends on your Windows scroll setting).">
          <Toggle label="Reverse swipe direction" checked={browser.swipe.reverse} onChange={(reverse) => updateBrowser((b) => ({ ...b, swipe: { ...b.swipe, reverse } }))} />
        </Row>
      </Section>

      <Section title="Startup">
        <Row label="When NEXUS starts" hint="Pinned tabs always come back. Tabs load when you open them.">
          <Segmented
            label="Startup"
            value={browser.startup}
            onChange={(startup) => updateBrowser((b) => ({ ...b, startup }))}
            options={[{ value: 'restore', label: 'Continue where I left off' }, { value: 'home', label: 'Open the homepage' }]}
          />
        </Row>
      </Section>

      <Section title="Downloads">
        <Row label="Download folder" hint={browser.downloads.folder ?? 'Your Windows Downloads folder'}>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className={btnPrimary} onClick={() => void chooseFolder()}>Change…</button>
            {browser.downloads.folder && (
              <button type="button" className={btnGhost} onClick={() => updateBrowser((b) => ({ ...b, downloads: { ...b.downloads, folder: null } }))}>Reset</button>
            )}
          </div>
        </Row>
        <Row label="Ask where to save each file">
          <Toggle checked={browser.downloads.askWhere} onChange={(v) => updateBrowser((b) => ({ ...b, downloads: { ...b.downloads, askWhere: v } }))} label="Ask where to save each file" />
        </Row>
      </Section>

      <BrowsersSection />
            </>
          )}

          {show('look') && (
            <>
      <Section title="Colour theme" description="Pick a mood. Light and dark are chosen separately under Interface.">
        <ThemePicker />
      </Section>

      <Section title="Window layout" description="Where the bars sit, and how much of them you see.">
        <LayoutPicker />
      </Section>

      <Section title="Look" description="Corner shapes and edge effects across the whole app.">
        <LookPicker />
      </Section>

      <Section title="Interface" description="Wallpaper, accent colour and homepage widgets are changed with Customise on the homepage (open a new tab).">
        <Row label="Theme" hint="Websites that support dark and light mode follow this too.">
          <Segmented
            label="Theme"
            value={appearance.themeMode}
            onChange={setThemeMode}
            options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]}
          />
        </Row>
        <Row label="Density" hint="How much space lists and tabs take.">
          <Segmented
            label="Density"
            value={appearance.density}
            onChange={setDensity}
            options={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }, { value: 'spacious', label: 'Spacious' }]}
          />
        </Row>
        <Row label="Animated background" hint="Soft drifting shapes in your theme's colours on the homepage when there is no wallpaper. Off is a still picture.">
          <Toggle checked={appearance.animateBackground} onChange={setAnimateBackground} label="Animated background" />
        </Row>
        <Row label="Sidebar position">
          <Segmented
            label="Sidebar position"
            value={appearance.sidebar.position}
            onChange={(position) => setSidebar({ position })}
            options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]}
          />
        </Row>
        <Row label="Sidebar width" hint="Width when the sidebar is open. It opens when you move the pointer onto it; Ctrl+B keeps it open.">
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Sidebar width"
              min={SIDEBAR_MIN_WIDTH}
              max={SIDEBAR_MAX_WIDTH}
              step={4}
              value={appearance.sidebar.width}
              onChange={(e) => setSidebar({ width: Number(e.target.value) })}
              className="w-36 accent-[var(--color-accent)]"
            />
            <span className="w-12 text-right tabular-nums text-muted">{appearance.sidebar.width}px</span>
          </div>
        </Row>
      </Section>
            </>
          )}

          {show('privacy') && (
            <>
      <Section title="App lock" description="Ask for your fingerprint, face or PIN (Windows Hello) to open NEXUS.">
        {lock.available === false ? (
          <p className="text-muted">Windows Hello isn’t set up on this computer, so the lock can’t be used. Set up a fingerprint, face or PIN in Windows Settings, Accounts, then Sign-in options, then come back.</p>
        ) : (
          <>
            <Row label="Lock NEXUS" hint="NEXUS locks when it starts, after you’ve been idle, and when Windows locks or sleeps. Pages are hidden while locked.">
              <Toggle label="Lock NEXUS" checked={browser.lock.enabled} onChange={(enabled) => updateBrowser((b) => ({ ...b, lock: { ...b.lock, enabled } }))} />
            </Row>
            {browser.lock.enabled && (
              <>
                <Row label="Lock after being idle" hint="Counts keyboard and mouse use anywhere on the computer.">
                  <select
                    aria-label="Lock after being idle"
                    value={browser.lock.idleMinutes}
                    onChange={(e) => updateBrowser((b) => ({ ...b, lock: { ...b.lock, idleMinutes: Number(e.target.value) } }))}
                    className="rounded-lg bg-fg/[0.08] px-2.5 py-1.5 text-fg outline-none"
                  >
                    {LOCK_IDLE_CHOICES.map((m) => (
                      <option key={m} value={m} className="bg-bg1">{m === 0 ? 'Never' : `${m} minute${m === 1 ? '' : 's'}`}</option>
                    ))}
                  </select>
                </Row>
                <Row label="Lock when Windows locks or sleeps">
                  <Toggle label="Lock with Windows" checked={browser.lock.onSystemLock} onChange={(onSystemLock) => updateBrowser((b) => ({ ...b, lock: { ...b.lock, onSystemLock } }))} />
                </Row>
              </>
            )}
            <p className="mt-2 text-[12px] leading-relaxed text-muted">This is a screen lock, not encryption: it keeps people out of the open app, but doesn’t scramble the files NEXUS keeps on disk. Audio from a page may keep playing while locked.</p>
          </>
        )}
      </Section>

      <Section title="History and site data">
        <Row label="Save browsing history" hint="Turn off to stop recording pages you visit. Existing history is kept until you clear it.">
          <Toggle checked={browser.saveHistory} onChange={(v) => updateBrowser((b) => ({ ...b, saveHistory: v }))} label="Save browsing history" />
        </Row>
        <div className="mt-3 border-t border-line pt-3">
          <Row label="Clear history" hint="Removes visited pages from the History page and the homepage widgets.">
            {confirm === 'history' ? (
              <div className="flex items-center gap-2">
                <button type="button" className={btnDanger} onClick={() => void clearHistory()}>Clear</button>
                <button type="button" className={btnGhost} onClick={() => setConfirm(null)}>Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <select aria-label="Time range" value={range} onChange={(e) => setRange(e.target.value as ClearRange)} className="h-8 rounded-md bg-fg/[0.06] px-2 text-muted outline-none">
                  {CLEAR_RANGES.map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}
                </select>
                <button type="button" className={btnGhost} onClick={() => { setDone(''); setConfirm('history') }}>Clear…</button>
              </div>
            )}
          </Row>
          <Row label="Clear cookies and cached files" hint="Signs you out of websites in every workspace.">
            {confirm === 'site' ? (
              <div className="flex items-center gap-2">
                <button type="button" className={btnDanger} onClick={() => void clearSite()}>Clear</button>
                <button type="button" className={btnGhost} onClick={() => setConfirm(null)}>Cancel</button>
              </div>
            ) : (
              <button type="button" className={btnGhost} onClick={() => { setDone(''); setConfirm('site') }}>Clear…</button>
            )}
          </Row>
          {done && <p role="status" className="mt-2 text-[12px] text-accent">{done}</p>}
        </div>
      </Section>

      <PrivacySecuritySection />
            </>
          )}

          {show('blocking') && (
            <>
              <AdsRedirectsSection />
            </>
          )}

          {show('ai') && (
            <>
      <AiSettingsSection />
            </>
          )}

          {show('shortcuts') && (
            <>
      <Section title="Keyboard shortcuts" description="Customising shortcuts is planned for a later phase.">
        {groups.map((g) => (
          <div key={g} className="mb-3 last:mb-0">
            <h3 className="mb-1 text-[12px] font-medium text-muted">{g}</h3>
            <dl>
              {SHORTCUT_HELP.filter((s) => s.group === g).map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-4 py-1">
                  <dt>{s.label}</dt>
                  <dd><kbd className="rounded bg-fg/[0.08] px-2 py-0.5 font-sans text-[12px] text-muted">{s.keys}</kbd></dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Section>
            </>
          )}

          {show('about') && (
            <>
      <Section title="Updates">
        <p className="text-muted">
          {update.status === 'unsupported' && 'Updates work in the installed app. You are running from source.'}
          {update.status === 'idle' && 'NEXUS checks for a new version a few seconds after it starts, then every few hours.'}
          {update.status === 'checking' && 'Checking for updates…'}
          {update.status === 'up-to-date' && 'You are on the latest version.'}
          {update.status === 'available' && `Version ${update.version} is available.`}
          {update.status === 'downloading' && `Downloading version ${update.version}: ${update.percent}%`}
          {update.status === 'ready' && `Version ${update.version} is ready. It installs when you restart (or the next time you close NEXUS).`}
          {update.status === 'error' && (update.error ?? 'The update check failed.')}
        </p>
        <div className="mt-2.5 flex gap-2">
          {update.status === 'available' && <button type="button" onClick={() => void window.nexus.updates.download()} className="rounded-lg bg-accent px-3 py-1.5 text-accent-fg hover:opacity-90">Download update</button>}
          {update.status === 'ready' && <button type="button" onClick={() => void window.nexus.updates.install()} className="rounded-lg bg-accent px-3 py-1.5 text-accent-fg hover:opacity-90">Restart and update</button>}
          {update.status !== 'unsupported' && update.status !== 'downloading' && update.status !== 'ready' && (
            <button type="button" disabled={update.status === 'checking'} onClick={() => void window.nexus.updates.check()} className="rounded-lg bg-fg/[0.08] px-3 py-1.5 text-fg hover:bg-fg/[0.12] disabled:opacity-50">Check now</button>
          )}
        </div>
      </Section>

      <Section title="About">
        {info ? (
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
            <dt className="text-muted">NEXUS</dt><dd>{info.version}</dd>
            <dt className="text-muted">Chromium</dt><dd>{info.chromium}</dd>
            <dt className="text-muted">Electron</dt><dd>{info.electron}</dd>
            <dt className="text-muted">Node.js</dt><dd>{info.node}</dd>
            <dt className="text-muted">System</dt><dd>{info.platform} {info.arch}</dd>
          </dl>
        ) : (
          <p className="text-muted">Loading…</p>
        )}
      </Section>
            </>
          )}
          </div>
        </ToneProvider>
      </div>
    </div>
  )
}

const CONTEXT_OPTIONS = [
  { value: '4096', label: '4K' },
  { value: '8192', label: '8K' },
  { value: '16384', label: '16K' },
  { value: '32768', label: '32K' }
] as const

function AiSettingsSection() {
  const ai = useSettings((s) => s.settings.ai)
  const updateAi = useSettings((s) => s.updateAi)
  const clearChat = useAiStore((s) => s.clear)
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [urlDraft, setUrlDraft] = useState(ai.ollamaUrl)
  const [cleared, setCleared] = useState(false)
  const urlError = urlDraft.trim() !== '' && normalizeOllamaUrl(urlDraft) === null

  const check = async (): Promise<void> => {
    setChecking(true)
    try {
      setStatus(await window.nexus.ai.getStatus())
    } catch {
      setStatus(null)
    } finally {
      setChecking(false)
    }
  }
  // Settings are saved a moment after they change, so re-check after that.
  useEffect(() => {
    const timer = setTimeout(() => void check(), 450)
    return () => clearTimeout(timer)
  }, [ai.enabled, ai.ollamaUrl])

  const models = status?.models ?? []
  const modelValue = ai.model
  const hasCustomModel = modelValue !== '' && !models.includes(modelValue)

  return (
    <Section
      title="AI assistant"
      description="Runs on a model on this computer through Ollama. Nothing is sent to any online service, and NEXUS never needs AI for normal browsing."
    >
      <Row label="Use the AI assistant" hint="While this is off, NEXUS never contacts any model.">
        <Toggle checked={ai.enabled} onChange={(enabled) => updateAi((a) => ({ ...a, enabled }))} label="Use the AI assistant" />
      </Row>

      <div className="my-2 rounded-lg bg-fg/[0.04] px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <p className={cn('select-text', status?.state === 'ready' ? 'text-fg' : 'text-muted')}>{checking ? 'Checking…' : (status?.message ?? 'Status unknown.')}</p>
          <button type="button" className={btnGhost} disabled={checking} onClick={() => void check()}>Check</button>
        </div>
      </div>

      <Row label="Model" hint="Automatic uses the first installed model. Bigger models answer better but need more memory.">
        <select
          aria-label="Model"
          value={modelValue}
          onChange={(e) => updateAi((a) => ({ ...a, model: e.target.value }))}
          className="h-9 max-w-[16rem] rounded-md bg-fg/[0.06] px-2 text-fg outline-none focus:ring-1 focus:ring-accent/60"
        >
          <option value="">Automatic</option>
          {hasCustomModel && <option value={modelValue}>{modelValue} (not installed)</option>}
          {models.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </Row>

      <div className="py-1.5">
        <p>Ollama address</p>
        <input
          value={urlDraft}
          spellCheck={false}
          aria-label="Ollama address"
          placeholder="http://127.0.0.1:11434"
          onChange={(e) => {
            const value = e.target.value
            setUrlDraft(value)
            const normalized = normalizeOllamaUrl(value)
            if (normalized) updateAi((a) => ({ ...a, ollamaUrl: normalized }))
          }}
          className={cn(inputCls, 'mt-1')}
        />
        <p className={cn('mt-1 text-[12px]', urlError ? 'text-danger' : 'text-muted')}>
          {urlError ? 'Only addresses on this computer are allowed (127.0.0.1 or localhost).' : 'Leave as it is unless you changed Ollama\'s port. Only this computer is allowed, for your safety.'}
        </p>
      </div>

      <Row label="Context size" hint={`How much of a page the model can read. Larger needs more memory. Default is ${CONTEXT_SIZE_DEFAULT / 1024}K.`}>
        <Segmented
          label="Context size"
          value={String(ai.contextSize) as (typeof CONTEXT_OPTIONS)[number]['value']}
          onChange={(v) => updateAi((a) => ({ ...a, contextSize: Number(v) }))}
          options={CONTEXT_OPTIONS}
        />
      </Row>

      <div className="mt-2 border-t border-line pt-2">
        <Row label="Let the assistant read pages" hint="Gives the text of the page you ask about to the local model. Off = plain chat only.">
          <Toggle checked={ai.sendPageContent} onChange={(sendPageContent) => updateAi((a) => ({ ...a, sendPageContent }))} label="Let the assistant read pages" />
        </Row>
        <Row label="Keep chat history" hint="Saves your questions and its answers on this computer (never the page text).">
          <Toggle checked={ai.keepHistory} onChange={(keepHistory) => updateAi((a) => ({ ...a, keepHistory }))} label="Keep chat history" />
        </Row>
        <Row label="Clear chat history" hint="Removes the saved conversation.">
          <button type="button" className={btnGhost} onClick={() => void clearChat().then(() => setCleared(true))}>{cleared ? 'Cleared' : 'Clear'}</button>
        </Row>
      </div>
    </Section>
  )
}


const DNS_LABEL: Record<DnsMode, string> = {
  off: 'Off (use my network)',
  automatic: 'Automatic',
  google: `Google: ${DNS_PROVIDERS.google.note}`,
  cloudflare: `Cloudflare: ${DNS_PROVIDERS.cloudflare.note}`,
  quad9: `Quad9: ${DNS_PROVIDERS.quad9.note}`,
  adguard: `AdGuard: ${DNS_PROVIDERS.adguard.note}`
}

function PrivacySecuritySection() {
  const privacy = useSettings((s) => s.settings.browser.privacy)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const [site, setSite] = useState('')
  const [siteError, setSiteError] = useState(false)
  const change = (patch: Partial<typeof privacy>): void => updateBrowser((b) => ({ ...b, privacy: { ...b.privacy, ...patch } }))

  const addSite = (): void => {
    const host = normalizeHost(site)
    if (!host || privacy.keepSites.length >= MAX_KEEP_SITES) return setSiteError(true)
    if (!privacy.keepSites.includes(host)) change({ keepSites: [...privacy.keepSites, host] })
    setSite('')
    setSiteError(false)
  }

  return (
    <Section
      title="Privacy and security"
      description="These settings only control what NEXUS keeps on this computer and what sites may store. Websites still see your IP address and can still recognise your browser by its fingerprint, so this is not anonymity. For a throwaway session, open a private workspace (the eye icon in the sidebar, or Ctrl+Shift+N)."
    >
      <Row label="Clear everything when NEXUS closes" hint="Deletes cookies, site data, cache, history, the downloads list and saved tabs at exit. Downloaded files stay where they are.">
        <Toggle checked={privacy.clearOnExit} onChange={(clearOnExit) => change({ clearOnExit })} label="Clear everything when NEXUS closes" />
      </Row>
      {privacy.clearOnExit && (
        <div className="mb-3 rounded-lg bg-fg/[0.04] p-3">
          <p className="mb-1 text-fg">Always keep these sites signed in</p>
          <p className="mb-2 text-[12px] text-muted">Cookies and stored data of these sites (and their subdomains) survive. Their cached files and history are still cleared.</p>
          <div className="flex gap-2">
            <input
              type="text"
              spellCheck={false}
              maxLength={253}
              value={site}
              placeholder="example.com"
              aria-label="Site to keep"
              onChange={(e) => { setSite(e.target.value); setSiteError(false) }}
              onKeyDown={(e) => e.key === 'Enter' && addSite()}
              className={cn(inputCls, siteError && 'ring-1 ring-danger')}
            />
            <button type="button" className={btnGhost} onClick={addSite}>Add</button>
          </div>
          {privacy.keepSites.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {privacy.keepSites.map((h) => (
                <li key={h} className="flex items-center gap-1 rounded-md bg-fg/[0.07] py-0.5 pl-2 pr-1">
                  {h}
                  <button type="button" aria-label={`Stop keeping ${h}`} onClick={() => change({ keepSites: privacy.keepSites.filter((x) => x !== h) })} className="grid h-5 w-5 place-items-center rounded text-muted hover:text-fg">×</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="border-t border-line pt-3">
        <Row label="Cookies" hint={privacy.cookies === 'block-all' ? 'Warning: most sites need cookies to keep you signed in, so logins will break. Pages that use local storage still work.' : privacy.cookies === 'block-third-party' ? 'Cookies that a page sets for a different site (most trackers). Detection is approximate; a few embedded sign-ins may stop working.' : 'Sites can store cookies normally.'}>
          <select
            aria-label="Cookie rules"
            value={privacy.cookies}
            onChange={(e) => change({ cookies: e.target.value as CookieMode })}
            className="h-8 rounded-md bg-fg/[0.06] px-2 text-fg outline-none"
          >
            {COOKIE_MODES.map((m) => (
              <option key={m} value={m}>{m === 'allow' ? 'Allow all' : m === 'block-third-party' ? 'Block third-party cookies' : 'Block all cookies (breaks logins)'}</option>
            ))}
          </select>
        </Row>
      </div>

      <div className="border-t border-line pt-3">
        <Row label="Secure DNS" hint="Encrypts the lookup that turns a site name into an address, so your network provider cannot read it. The provider you pick can, so choose one you trust. If pages stop loading, set this back to Off (some work and school networks block it).">
          <select
            aria-label="Secure DNS"
            value={privacy.dns}
            onChange={(e) => change({ dns: e.target.value as DnsMode })}
            className="h-8 max-w-[260px] rounded-md bg-fg/[0.06] px-2 text-fg outline-none"
          >
            {DNS_MODES.map((m) => <option key={m} value={m}>{DNS_LABEL[m]}</option>)}
          </select>
        </Row>
        {privacy.dns === 'automatic' && <p className="text-[12px] text-muted">Automatic uses encrypted DNS only if your current DNS server supports it, and falls back otherwise.</p>}
      </div>
    </Section>
  )
}


function HostListEditor({ label, placeholder, hosts, max, onChange }: { label: string; placeholder: string; hosts: string[]; max: number; onChange: (hosts: string[]) => void }) {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const add = (): void => {
    const host = normalizeHost(text)
    if (!host || hosts.length >= max) return setBad(true)
    if (!hosts.includes(host)) onChange([...hosts, host])
    setText('')
    setBad(false)
  }
  return (
    <div>
      <div className="flex gap-2">
        <input
          type="text"
          spellCheck={false}
          maxLength={253}
          value={text}
          placeholder={placeholder}
          aria-label={label}
          onChange={(e) => { setText(e.target.value); setBad(false) }}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          className={cn(inputCls, bad && 'ring-1 ring-danger')}
        />
        <button type="button" className={btnGhost} onClick={add}>Add</button>
      </div>
      {hosts.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {hosts.map((h) => (
            <li key={h} className="flex items-center gap-1 rounded-md bg-fg/[0.07] py-0.5 pl-2 pr-1">
              {h}
              <button type="button" aria-label={`Remove ${h}`} onClick={() => onChange(hosts.filter((x) => x !== h))} className="grid h-5 w-5 place-items-center rounded text-muted hover:text-fg">×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AdsRedirectsSection() {
  const privacy = useSettings((s) => s.settings.browser.privacy)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [bad, setBad] = useState(false)
  const change = (patch: Partial<typeof privacy>): void => updateBrowser((b) => ({ ...b, privacy: { ...b.privacy, ...patch } }))

  const addRule = (): void => {
    const f = normalizeHost(from)
    const t = normalizeHost(to)
    const next = f && t ? sanitizeRedirects([...privacy.redirects, { from: f, to: t }]) : []
    // sanitizeRedirects drops loops, chains and duplicates; if the new rule did not survive, tell the user.
    if (!f || !t || !next.some((r) => r.from === f && r.to === t)) return setBad(true)
    change({ redirects: next })
    setFrom('')
    setTo('')
    setBad(false)
  }

  return (
    <>
      <Section
        title="Ad blocker"
        description="Blocks requests to about 4,500 known ad and tracker domains before they load. It works on the network level, so it cannot remove ads that a site serves from its own address (for example most YouTube video ads), and it does not hide empty ad spaces."
      >
        <Row label="Block ads and trackers" hint="The shield in the address bar shows how many were blocked on the page, and pauses blocking for one site when you click it.">
          <Toggle checked={privacy.adBlock} onChange={(adBlock) => change({ adBlock })} label="Block ads and trackers" />
        </Row>
        <div className="border-t border-line pt-3">
          <p className="mb-1 text-fg">Paused on these sites</p>
          <p className="mb-2 text-[12px] text-muted">Some sites refuse to work with an ad blocker, or break when one is on. Add them here.</p>
          <HostListEditor label="Site to pause on" placeholder="example.com" hosts={privacy.adAllow} max={MAX_KEEP_SITES} onChange={(adAllow) => change({ adAllow })} />
        </div>
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-1 text-fg">Always block these domains</p>
          <p className="mb-2 text-[12px] text-muted">Your own additions. A domain also blocks its subdomains. Works even when the ad blocker above is off.</p>
          <HostListEditor label="Domain to block" placeholder="annoying-tracker.com" hosts={privacy.customBlock} max={MAX_CUSTOM_BLOCKS} onChange={(customBlock) => change({ customBlock })} />
        </div>
      </Section>

      <Section
        title="Site redirects"
        description="When you open the first site, NEXUS opens the second one instead and keeps the rest of the address (path and search). Only the exact site and its www version are redirected, and rules cannot chain or loop."
      >
        <div className="flex flex-wrap items-center gap-2">
          <input type="text" spellCheck={false} aria-label="Redirect from" placeholder="reddit.com" value={from} onChange={(e) => { setFrom(e.target.value); setBad(false) }} className={cn(inputCls, 'min-w-[140px] flex-1', bad && 'ring-1 ring-danger')} />
          <span className="text-muted">→</span>
          <input type="text" spellCheck={false} aria-label="Redirect to" placeholder="old.reddit.com" value={to} onChange={(e) => { setTo(e.target.value); setBad(false) }} onKeyDown={(e) => e.key === 'Enter' && addRule()} className={cn(inputCls, 'min-w-[140px] flex-1', bad && 'ring-1 ring-danger')} />
          <button type="button" className={btnGhost} onClick={addRule}>Add</button>
        </div>
        {bad && <p className="mt-2 text-[12px] text-danger">That rule is not valid: use two different site names, and the target cannot itself be redirected.</p>}
        {privacy.redirects.length === 0 ? (
          <p className="mt-3 text-[12px] text-muted">No redirects yet. Example: reddit.com → old.reddit.com.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1">
            {privacy.redirects.map((r) => (
              <li key={r.from} className="flex items-center gap-2 rounded-md bg-fg/[0.05] px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate">{r.from}<span className="mx-2 text-muted">→</span>{r.to}</span>
                <button type="button" aria-label={`Remove redirect for ${r.from}`} onClick={() => change({ redirects: privacy.redirects.filter((x) => x.from !== r.from) })} className="grid h-6 w-6 place-items-center rounded text-muted hover:text-fg">×</button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}


function BrowsersSection() {
  const [browsers, setBrowsers] = useState<ExternalBrowser[] | null>(null)
  const [chromium, setChromium] = useState('')
  useEffect(() => {
    let alive = true
    void window.nexus.externalBrowsers.list().then((l) => alive && setBrowsers(l)).catch(() => alive && setBrowsers([]))
    void window.nexus.app.getInfo().then((i) => alive && setChromium(i.chromium)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  return (
    <Section
      title="Browser engine"
      description="NEXUS runs on Chromium, the same engine as Chrome, Edge and Brave. Engines such as Firefox's or Safari's cannot run inside an Electron app. For pages that need another browser, NEXUS opens them in the copy installed on this computer: click the NEXUS logo at the top of the sidebar."
    >
      <div className="mb-3 flex items-center gap-3 rounded-xl border-2 border-accent bg-accent/10 p-2.5">
        <span aria-hidden className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-lg bg-accent text-accent-fg">N</span>
        <div className="min-w-0 flex-1">
          <p>NEXUS (Chromium)</p>
          <p className="text-[12px] text-muted">{chromium ? `Engine version ${chromium}` : 'The engine NEXUS runs on'}</p>
        </div>
        <span className="text-[12px] text-accent">In use</span>
      </div>
      <p className="mb-2 text-[11px] uppercase tracking-wider text-muted">Other browsers on this computer</p>
      {browsers === null ? (
        <p className="text-muted">Looking…</p>
      ) : browsers.length === 0 ? (
        <p className="text-muted">None found.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {browsers.map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl border border-glass-line bg-fg/[0.03] p-2.5">
              <BrandIcon id={b.id} />
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}
