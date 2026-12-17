import type { ReactNode } from 'react'
import { ChevronRight, Fingerprint, Palette, RefreshCw, ShieldCheck, Hand, LayoutDashboard, Search, type LucideIcon } from 'lucide-react'
import { BrandIcon } from '@/components/Common/BrandIcon'
import { Toggle } from '@/components/Common/Toggle'
import { useLock } from '@/hooks/useLock'
import { useUpdates } from '@/hooks/useUpdates'
import { useSettings } from '@/stores/settingsStore'
import { DNS_PROVIDERS } from '../../../shared/privacy'
import { SEARCH_ENGINES } from '../../../shared/search'
import { presetById } from '../../../shared/themes'
import { IconChip } from './kit'

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

function Tile({ icon, color, title, status, go, children }: { icon: LucideIcon; color: string; title: string; status: ReactNode; go: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={go}
      className="glass-soft group flex flex-col gap-3 rounded-2xl p-4 text-left transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="flex items-center gap-3">
        <IconChip icon={icon} color={color} size={34} />
        <span className="flex-1 text-[14px] font-semibold">{title}</span>
        <ChevronRight size={15} className="text-muted transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className="flex items-center gap-2 text-muted">{status}</div>
      {children}
    </button>
  )
}

function Quick({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="glass-soft flex items-center justify-between gap-3 rounded-2xl p-4">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="text-[12px] text-muted">{hint}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

/** The landing page of Settings: what is on, at a glance, with the most-used switches right here. */
export function Overview({ go }: { go: (category: string) => void }) {
  const settings = useSettings((s) => s.settings)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const setAnimateBackground = useSettings((s) => s.setAnimateBackground)
  const lock = useLock()
  const update = useUpdates()
  const { appearance, browser } = settings
  const engine = SEARCH_ENGINES.find((e) => e.id === browser.search.engineId)
  const preset = presetById(appearance.preset)
  const p = browser.privacy
  const privacyBits = [
    p.adBlock ? 'Ad blocker on' : 'Ad blocker off',
    p.dns === 'off' ? 'Normal DNS' : p.dns === 'automatic' ? 'Secure DNS: automatic' : `Secure DNS: ${DNS_PROVIDERS[p.dns].label}`,
    p.clearOnExit ? 'Clears data on exit' : null
  ].filter(Boolean)
  const updateText: Record<string, string> = {
    unsupported: 'Works in the installed app', idle: 'Checks automatically', checking: 'Checking…', 'up-to-date': 'Up to date',
    available: `Version ${update.version} available`, downloading: `Downloading ${update.percent}%`, ready: 'Ready: restart to update', error: 'Last check failed'
  }

  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Quick label="Ad blocker" hint="Blocks ads and trackers on every page" checked={p.adBlock} onChange={(adBlock) => updateBrowser((b) => ({ ...b, privacy: { ...b.privacy, adBlock } }))} />
        <Quick label="Animated background" hint="Drifting petals and moving wallpapers" checked={appearance.animateBackground} onChange={setAnimateBackground} />
        <Quick label="Touchpad swipe" hint="Two fingers sideways = back / forward" checked={browser.swipe.enabled} onChange={(enabled) => updateBrowser((b) => ({ ...b, swipe: { ...b.swipe, enabled } }))} />
        <Quick label="Save history" hint="Remember the pages you visit" checked={browser.saveHistory} onChange={(saveHistory) => updateBrowser((b) => ({ ...b, saveHistory }))} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Tile icon={Palette} color="#ff6fa8" title="Colour theme" go={() => go('look')}
          status={<><span className="font-medium text-fg">{preset.name}</span><span>· {cap(appearance.themeMode)} mode</span></>}>
          <div className="flex gap-1.5">
            {[...preset.palette.swatches, 'var(--color-accent)', 'var(--color-bg2)', 'var(--color-bg1)'].slice(0, 4).map((c, i) => (
              <span key={i} className="h-5 flex-1 rounded-md border border-glass-line" style={{ background: c }} />
            ))}
          </div>
        </Tile>
        <Tile icon={LayoutDashboard} color="#ff6fa8" title="Layout and look" go={() => go('look')}
          status={<span><span className="font-medium text-fg">{cap(appearance.layout)}</span> layout · <span className="font-medium text-fg">{cap(appearance.look)}</span> look</span>} />
        <Tile icon={Search} color="#4aa8ff" title="Search engine" go={() => go('browsing')}
          status={<>{engine && <BrandIcon id={engine.id} size={14} />}<span className="font-medium text-fg">{engine?.name ?? 'Custom'}</span></>} />
        <Tile icon={ShieldCheck} color="#34c98a" title="Privacy and security" go={() => go('privacy')}
          status={<span>{privacyBits.join(' · ')}</span>} />
        <Tile icon={Fingerprint} color="#34c98a" title="App lock" go={() => go('privacy')}
          status={<span className="font-medium text-fg">{lock.available === false ? 'Needs Windows Hello' : browser.lock.enabled ? 'On' : 'Off'}</span>} />
        <Tile icon={Hand} color="#4aa8ff" title="Touchpad gestures" go={() => go('browsing')}
          status={<span className="font-medium text-fg">{browser.swipe.enabled ? 'Swipe is on' : 'Swipe is off'}</span>} />
        <Tile icon={RefreshCw} color="#8b97a8" title="Updates" go={() => go('about')}
          status={<span className="font-medium text-fg">{updateText[update.status] ?? ''}</span>} />
      </div>
    </>
  )
}
