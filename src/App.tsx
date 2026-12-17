import { useEffect } from 'react'
import { Toolbar } from '@/components/AddressBar/Toolbar'
import { Sidebar } from '@/components/Sidebar/Sidebar'
import { Viewport } from '@/components/Browser/Viewport'
import { cn } from '@/lib/cn'
import { useAiSync } from '@/hooks/useAiSync'
import { useBrowserSync } from '@/hooks/useBrowserSync'
import { useLibrarySync } from '@/hooks/useLibrarySync'
import { LockScreen } from '@/components/Common/LockScreen'
import { WallpaperLayer } from '@/components/Common/WallpaperLayer'
import { SakuraScene } from '@/components/Common/SakuraScene'
import { useActiveTab } from '@/stores/browserStore'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'

export default function App() {
  // Keyboard shortcuts are handled in the main process (so they also work while a page has focus).
  useBrowserSync()
  useLibrarySync()
  useAiSync()
  const ready = useSettings((s) => s.ready)
  const wallpaperUrl = useSettings((s) => s.wallpaperUrl)
  const wallpaperKind = useSettings((s) => s.wallpaperKind)
  const blur = useSettings((s) => s.settings.appearance.wallpaperBlur)
  const veil = useSettings((s) => s.settings.appearance.wallpaperVeil)
  const glassOpacity = useSettings((s) => s.settings.appearance.glassOpacity)
  const animate = useSettings((s) => s.settings.appearance.animateBackground)
  const tab = useActiveTab()
  const section = useUiStore((s) => s.activeSection)
  // Petals only move while the homepage is actually visible.
  const sceneVisible = section === 'home' && !!tab && tab.url === ''
  const sidebarRight = useSettings((s) => s.settings.appearance.sidebar.position === 'right')

  useEffect(() => {
    void useSettings.getState().load()
  }, [])

  // Hold the first paint until the saved theme is known, so there is no flash of the wrong colours.
  if (!ready) return <div className="h-full bg-bg0"><LockScreen /></div>

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-bg0"
      style={{ '--glass-blur': `${blur}px`, '--glass-alpha': `${glassOpacity}%` } as React.CSSProperties}
    >
      {/* One sharp wallpaper for the whole window. Glass panels blur it themselves, so nothing can drift out of line. */}
      {!wallpaperUrl && <SakuraScene animated={animate} paused={!sceneVisible} />}
      {wallpaperUrl && (
        <>
          <WallpaperLayer url={wallpaperUrl} kind={wallpaperKind} paused={!animate || (section === 'home' && !!tab && tab.url !== '')} />
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `color-mix(in srgb, var(--wallpaper-scrim-color) ${veil}%, transparent)` }} />
        </>
      )}
      <Toolbar />
      <LockScreen />
      <div className={cn('relative flex min-h-0 flex-1', sidebarRight && 'flex-row-reverse')}>
        <Sidebar />
        <Viewport />
      </div>
    </div>
  )
}
