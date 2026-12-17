import { lazy, Suspense, useEffect, useRef } from 'react'
import { NAV_ITEMS, type SectionId } from '@/config/navigation'
import { cn } from '@/lib/cn'
import { useActivePrompt, useActiveTab, useSplit } from '@/stores/browserStore'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { ErrorPage } from './ErrorPage'
import { HomePage } from '@/components/Home/HomePage'
import { PermissionBar } from './PermissionBar'
import { SplitLayer } from './SplitLayer'

function ComingLater({ label, phase }: { label: string; phase: number }) {
  return (
    <div className="grid h-full place-items-center px-6 text-center">
      <div>
        <h2 className="font-display text-[20px] font-semibold">{label}</h2>
        <p className="mt-2 text-muted">This section is built in Phase {phase}.</p>
      </div>
    </div>
  )
}

// Pages the user opens only now and then are loaded on first use, which keeps start-up light.
const page = <T extends string>(load: () => Promise<Record<T, React.ComponentType>>, name: T) =>
  lazy(() => load().then((m) => ({ default: m[name] })))
const ExtensionsPage = page(() => import('@/pages/ExtensionsPage'), 'ExtensionsPage')
const BookmarksPage = page(() => import('@/pages/BookmarksPage'), 'BookmarksPage')
const DownloadsPage = page(() => import('@/pages/DownloadsPage'), 'DownloadsPage')
const HistoryPage = page(() => import('@/pages/HistoryPage'), 'HistoryPage')
const SettingsPage = page(() => import('@/pages/SettingsPage'), 'SettingsPage')
const WorkspacesPage = page(() => import('@/pages/WorkspacesPage'), 'WorkspacesPage')
const AiPanel = page(() => import('@/components/AI/AiPanel'), 'AiPanel')

function SectionPage({ section }: { section: SectionId }) {
  switch (section) {
    case 'bookmarks': return <BookmarksPage />
    case 'history': return <HistoryPage />
    case 'downloads': return <DownloadsPage />
    case 'workspaces': return <WorkspacesPage />
    case 'extensions': return <ExtensionsPage />
    case 'settings': return <SettingsPage />
    default: {
      const item = NAV_ITEMS.find((i) => i.id === section)
      return item ? <ComingLater label={item.label} phase={item.phase} /> : null
    }
  }
}

export function Viewport() {
  const section = useUiStore((s) => s.activeSection)
  const tab = useActiveTab()
  const prompt = useActivePrompt()
  const wallpaperUrl = useSettings((s) => s.wallpaperUrl)
  const sidebarRight = useSettings((s) => s.settings.appearance.sidebar.position === 'right')
  const split = useSplit()
  const aiOpen = useUiStore((s) => s.aiPanelOpen)
  const surfaceRef = useRef<HTMLDivElement>(null)

  /**
   * The page itself is a native view owned by the main process. We only tell it WHERE to draw:
   * the rectangle of `surfaceRef`. Outside the browsing section we report null, which hides pages.
   */
  useEffect(() => {
    const api = window.nexus.browser
    const el = surfaceRef.current
    if (section !== 'home' || !el) {
      void api.setBounds(null)
      return
    }

    let frame = 0
    const report = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        let left = r.left
        let right = r.right
        // A sidebar that is open over the page area must stay visible, so the native page view steps aside.
        const nav = document.querySelector('nav[aria-label="Primary"]')?.getBoundingClientRect()
        if (nav && nav.right > r.left && nav.left < r.right) {
          if (nav.left + nav.width / 2 < r.left + r.width / 2) left = Math.max(left, nav.right + 8)
          else right = Math.min(right, nav.left - 8)
        }
        void api.setBounds({ x: Math.round(left), y: Math.round(r.y), width: Math.max(0, Math.round(right - left)), height: Math.round(r.height) })
      })
    }

    const observer = new ResizeObserver(report)
    observer.observe(el)
    const nav = document.querySelector('nav[aria-label="Primary"]')
    if (nav) observer.observe(nav) // fires on every frame while the sidebar opens or closes
    window.addEventListener('resize', report)
    report()

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', report)
      cancelAnimationFrame(frame)
    }
  }, [section])

  const isHomepage = !!tab && tab.url === '' && !tab.error

  return (
    <main
      className={cn(
        'mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl',
        sidebarRight ? 'ml-2' : 'mr-2',
        // On the homepage the wallpaper itself is the background; everywhere else the card is frosted glass.
        isHomepage && section === 'home' && !split ? 'border border-glass-line' : 'glass'
      )}
    >
      {section === 'home' ? (
        // The assistant sits in the layout beside the page (never over it): the page area simply gets narrower,
        // and the ResizeObserver above reports the new rectangle to the native page view.
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            {prompt && <PermissionBar prompt={prompt} />}
            <div ref={surfaceRef} className="relative min-h-0 flex-1 overflow-auto">
              {split ? <SplitLayer split={split} surfaceRef={surfaceRef} /> : tab?.error ? <ErrorPage error={tab.error} /> : isHomepage ? <HomePage /> : null}
            </div>
          </div>
          {aiOpen && <Suspense fallback={null}><AiPanel /></Suspense>}
        </div>
      ) : (
        <Suspense fallback={null}><SectionPage section={section} /></Suspense>
      )}
    </main>
  )
}
