import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Columns2, PanelLeft, RotateCw, X } from 'lucide-react'
import { IconButton } from '@/components/Common/IconButton'
import { cn } from '@/lib/cn'
import { useActiveTab, useSplit } from '@/stores/browserStore'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { WindowControls } from '@/components/Common/WindowControls'
import { AddressBar } from './AddressBar'
import { LockButton } from './LockButton'
import { OfflineBadge } from './OfflineBadge'
import { UpdateButton } from './UpdateButton'

const HIDE_DELAY = 700

export function Toolbar() {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const layout = useSettings((s) => s.settings.appearance.layout)
  const shown = useUiStore((s) => s.chromeShown)
  const setShown = useUiStore((s) => s.setChromeShown)
  const addressToken = useUiStore((s) => s.addressFocusToken)
  const tab = useActiveTab()
  const split = useSplit()
  const browser = window.nexus.browser
  const loading = tab?.isLoading ?? false
  const hasPage = (tab?.url ?? '') !== ''
  const zen = layout === 'zen'
  const floating = layout === 'floating'
  const boxRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const reveal = (): void => { clearTimeout(timer.current); setShown(true) }
  const hideSoon = (): void => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      // Stay open while the address bar (or anything in the bar) has focus.
      if (!boxRef.current?.contains(document.activeElement)) setShown(false)
    }, HIDE_DELAY)
  }

  useEffect(() => {
    if (!zen) return
    // Ctrl+L / "focus address bar" must also show the bar.
    if (addressToken > 0) reveal()
    // A native page view takes the pointer without telling the interface, so also hide on blur.
    const close = (): void => { clearTimeout(timer.current); setShown(false) }
    window.addEventListener('blur', close)
    document.documentElement.addEventListener('pointerleave', close)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('blur', close)
      document.documentElement.removeEventListener('pointerleave', close)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zen, addressToken])

  const bar = (
    <header
      className={cn(
        'app-drag relative z-10 flex shrink-0 items-center gap-1 px-2',
        floating ? 'glass mx-auto h-10 w-full max-w-[980px] flex-1 rounded-full px-3' : 'h-10'
      )}
    >
      <IconButton icon={PanelLeft} label="Toggle sidebar (Ctrl+B)" onClick={toggleSidebar} />
      <IconButton icon={ArrowLeft} label="Back (Alt+Left)" disabled={!tab?.canGoBack} onClick={() => void browser.back()} />
      <IconButton icon={ArrowRight} label="Forward (Alt+Right)" disabled={!tab?.canGoForward} onClick={() => void browser.forward()} />
      {loading ? (
        <IconButton icon={X} label="Stop loading" onClick={() => void browser.stop()} />
      ) : (
        <IconButton icon={RotateCw} label="Reload (Ctrl+R)" disabled={!hasPage} onClick={() => void browser.reload()} />
      )}

      <IconButton
        icon={Columns2}
        label={split ? 'Close split view' : 'Split view: open a second page next to this one'}
        disabled={!split && !hasPage}
        onClick={() => void (split ? browser.closeSplit() : browser.startSplit())}
      />

      <AddressBar />

      <OfflineBadge />

      <LockButton />

      <UpdateButton />

      {!floating && <WindowControls />}

      {loading && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-full" aria-hidden>
          <div className="loading-bar h-full w-1/3 bg-accent" />
        </div>
      )}
    </header>
  )

  if (floating) {
    // The pill floats; the empty space around it still drags the window.
    return (
      <div className="app-drag relative z-10 flex shrink-0 items-center gap-2 px-3 pb-1 pt-2">
        {bar}
        <div className="glass h-10 shrink-0 overflow-hidden rounded-full"><WindowControls bare /></div>
      </div>
    )
  }

  if (zen) {
    return (
      <div
        ref={boxRef}
        className="relative z-20 min-h-[6px] shrink-0"
        onPointerEnter={reveal}
        onPointerLeave={hideSoon}
        onFocusCapture={reveal}
        onBlurCapture={hideSoon}
      >
        <div className="grid transition-[grid-template-rows] duration-200 ease-out" style={{ gridTemplateRows: shown ? '1fr' : '0fr' }}>
          <div className="min-h-0 overflow-hidden" aria-hidden={!shown}>{bar}</div>
        </div>
      </div>
    )
  }

  return bar
}
