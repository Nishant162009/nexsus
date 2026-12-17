import { useState, type ReactNode } from 'react'
import { Copy, ImagePlus, RotateCcw, Trash2 } from 'lucide-react'
import { DEFAULT_ACCENT } from '../../../shared/palette'
import { WIDGET_TYPES, defaultWidgetStyle } from '../../../shared/settings'
import { variantsOf } from '../../../shared/widgetVariants'
import { cn } from '@/lib/cn'
import { presetById } from '../../../shared/themes'
import { LayoutPicker, LookPicker } from '@/components/Common/ShellPicker'
import { ThemePicker } from '@/components/Common/ThemePicker'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { WIDGET_META } from '@/widgets/meta'

function Slider({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-muted">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--color-accent)]" />
      <span className="w-9 shrink-0 text-right tabular-nums text-fg">{value}{unit}</span>
    </label>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-glass-line pt-4 first:border-t-0 first:pt-0">
      <h3 className="mb-2.5 font-medium text-fg">{title}</h3>
      {children}
    </section>
  )
}

export function CustomizePanel() {
  const appearance = useSettings((s) => s.settings.appearance)
  const wallpaperUrl = useSettings((s) => s.wallpaperUrl)
  const chooseWallpaper = useSettings((s) => s.chooseWallpaper)
  const clearWallpaper = useSettings((s) => s.clearWallpaper)
  const setAccent = useSettings((s) => s.setAccent)
  const setBlur = useSettings((s) => s.setBlur)
  const setVeil = useSettings((s) => s.setVeil)
  const setGlassOpacity = useSettings((s) => s.setGlassOpacity)
  const setWidgetStyle = useSettings((s) => s.setWidgetStyle)
  const setWidgetVariant = useSettings((s) => s.setWidgetVariant)
  const setWidgetData = useSettings((s) => s.setWidgetData)
  const duplicateWidget = useSettings((s) => s.duplicateWidget)
  const removeWidget = useSettings((s) => s.removeWidget)
  const selectedId = useUiStore((s) => s.selectedWidgetId)
  const picked = useSettings((s) => s.settings.home.widgets.find((w) => w.id === selectedId))
  const selectWidget = useUiStore((s) => s.selectWidget)
  const addWidget = useSettings((s) => s.addWidget)
  const resetLayout = useSettings((s) => s.resetLayout)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const swatches = appearance.palette?.swatches ?? presetById(appearance.preset).palette.swatches
  const current = appearance.accent ?? swatches[0] ?? DEFAULT_ACCENT
  const options = [...new Set([...swatches, DEFAULT_ACCENT])]

  const pick = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      await chooseWallpaper()
    } catch {
      setError("That file couldn't be used and the wallpaper was removed. Try a JPG, PNG, GIF, WebP, or a video in H.264 MP4 or VP9 WebM format.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside
      aria-label="Customise homepage"
      className="absolute bottom-3 right-3 top-14 z-[100000] flex w-[288px] flex-col gap-4 overflow-y-auto rounded-xl border border-glass-line bg-glass p-4 shadow-xl shadow-black/30 backdrop-blur-xl"
    >
      <Section title="Wallpaper">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void pick()}
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-accent px-3 py-1.5 font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <ImagePlus size={14} strokeWidth={1.75} />
            {busy ? 'Reading…' : 'Choose image or video'}
          </button>
          <button
            type="button"
            disabled={!wallpaperUrl}
            aria-label="Remove wallpaper"
            title="Remove wallpaper"
            onClick={() => void clearWallpaper()}
            className="grid w-9 place-items-center rounded-md bg-fg/[0.07] text-muted transition-colors hover:text-fg disabled:opacity-40"
          >
            <Trash2 size={14} strokeWidth={1.75} />
          </button>
        </div>
        {wallpaperUrl && (
          <div className="mt-3">
            <Slider label="Overlay" value={appearance.wallpaperVeil} min={0} max={80} unit="%" onChange={setVeil} />
            <p className="mt-1 text-[12px] leading-relaxed text-muted">The whitish (light theme) or dark (dark theme) layer over your wallpaper. Set it to 0 to see the wallpaper as it is.</p>
          </div>
        )}
        <p className="mt-2 text-[12px] leading-relaxed text-muted">JPG, PNG, GIF, WebP, MP4 or WebM. Videos play muted on a loop and pause while you browse a page or when Animated background is off. NEXUS takes its colours from the picture.</p>
        {error && <p className="mt-2 text-[12px] text-danger">{error}</p>}
      </Section>

      <Section title="Glass">
        <div className="flex flex-col gap-2.5">
          <Slider label="Blur" value={appearance.wallpaperBlur} min={0} max={40} unit="px" onChange={setBlur} />
          <Slider label="Transparency" value={100 - appearance.glassOpacity} min={0} max={100} unit="%" onChange={(v) => setGlassOpacity(100 - v)} />
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">Applies to the sidebar, panels and every widget that has no look of its own.</p>
      </Section>

      <Section title="Selected widget">
        {!picked ? (
          <p className="text-[12px] leading-relaxed text-muted">Click a widget on the page to change its own glass look.</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            <p className="flex items-center gap-2 text-fg">
              {(() => { const Icon = WIDGET_META[picked.type].icon; return <Icon size={14} strokeWidth={1.75} className="text-accent" /> })()}
              {WIDGET_META[picked.type].title}
            </p>
            {variantsOf(picked.type).length > 1 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-muted">Design</span>
                <div className="flex flex-wrap gap-1.5">
                  {variantsOf(picked.type).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={picked.variant === v.id}
                      onClick={() => setWidgetVariant(picked.id, v.id)}
                      className={cn('rounded-full px-2.5 py-1 text-[12px] transition-colors', picked.variant === v.id ? 'bg-accent text-accent-fg' : 'bg-fg/[0.07] text-muted hover:text-fg')}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {picked.type === 'clock' && (
              <div className="flex flex-col gap-1.5">
                {([['h24', '24-hour time'], ['seconds', 'Show seconds']] as const).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 text-muted">
                    <span className="w-28 shrink-0">{label}</span>
                    <input type="checkbox" checked={picked.data[key]} onChange={(e) => setWidgetData(picked.id, { ...picked.data, [key]: e.target.checked })} className="accent-[var(--color-accent)]" />
                  </label>
                ))}
              </div>
            )}
            <Slider label="Blur" value={picked.style.blur ?? appearance.wallpaperBlur} min={0} max={40} unit="px" onChange={(v) => setWidgetStyle(picked.id, { blur: v })} />
            <Slider label="Transparency" value={100 - (picked.style.opacity ?? appearance.glassOpacity)} min={0} max={100} unit="%" onChange={(v) => setWidgetStyle(picked.id, { opacity: 100 - v })} />
            <Slider label="Corners" value={picked.style.radius} min={0} max={32} unit="px" onChange={(v) => setWidgetStyle(picked.id, { radius: v })} />
            <div className="flex items-center gap-3 text-muted">
              <span className="w-20 shrink-0">Tint</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-label="No tint"
                  title="Theme colour"
                  onClick={() => setWidgetStyle(picked.id, { tint: null })}
                  className={cn('h-6 w-6 rounded-full border-2 bg-bg1', picked.style.tint === null ? 'border-fg' : 'border-glass-line')}
                />
                {[...options, '#f4a6c0', '#7fb5ff', '#ffd27f', '#ffffff', '#000000'].slice(0, 8).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Tint ${hex}`}
                    onClick={() => setWidgetStyle(picked.id, { tint: hex })}
                    style={{ backgroundColor: hex }}
                    className={cn('h-6 w-6 rounded-full border-2', picked.style.tint?.toLowerCase() === hex.toLowerCase() ? 'border-fg' : 'border-transparent')}
                  />
                ))}
                <label title="Pick any colour" className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full border border-dashed border-muted">
                  <input type="color" aria-label="Custom tint" value={picked.style.tint ?? '#888888'} onChange={(e) => setWidgetStyle(picked.id, { tint: e.target.value })} className="absolute -inset-2 h-12 w-12 cursor-pointer opacity-0" />
                </label>
              </div>
            </div>
            <label className="flex items-center gap-3 text-muted">
              <span className="w-20 shrink-0">Border</span>
              <input type="checkbox" checked={picked.style.border} onChange={(e) => setWidgetStyle(picked.id, { border: e.target.checked })} className="accent-[var(--color-accent)]" />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setWidgetStyle(picked.id, defaultWidgetStyle())} className="flex-1 rounded-md bg-fg/[0.07] py-1.5 text-muted transition-colors hover:text-fg">Reset look</button>
              <button type="button" aria-label="Duplicate widget" title="Duplicate" onClick={() => duplicateWidget(picked.id)} className="grid w-9 place-items-center rounded-md bg-fg/[0.07] text-muted transition-colors hover:text-fg"><Copy size={14} /></button>
              <button type="button" aria-label="Remove widget" title="Remove" onClick={() => { removeWidget(picked.id); selectWidget(null) }} className="grid w-9 place-items-center rounded-md bg-fg/[0.07] text-muted transition-colors hover:text-danger"><Trash2 size={14} /></button>
            </div>
          </div>
        )}
      </Section>

      <Section title="Colour theme">
        <ThemePicker compact />
      </Section>

      <Section title="Window layout">
        <LayoutPicker />
      </Section>

      <Section title="Look">
        <LookPicker />
      </Section>

      <Section title="Accent colour">
        <div className="flex flex-wrap items-center gap-2">
          {options.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Use accent ${hex}`}
              aria-pressed={current.toLowerCase() === hex.toLowerCase()}
              onClick={() => setAccent(hex)}
              style={{ backgroundColor: hex }}
              className={cn('h-7 w-7 rounded-full border-2 transition-transform hover:scale-105', current.toLowerCase() === hex.toLowerCase() ? 'border-fg' : 'border-transparent')}
            />
          ))}
          <label title="Pick any colour" className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-dashed border-muted">
            <input
              type="color"
              aria-label="Custom accent colour"
              value={current}
              onChange={(e) => setAccent(e.target.value)}
              className="absolute -inset-2 h-12 w-12 cursor-pointer opacity-0"
            />
          </label>
        </div>
        {appearance.accent && (
          <button type="button" onClick={() => setAccent(null)} className="mt-2.5 text-[12px] text-muted underline-offset-2 hover:text-fg hover:underline">
            Reset accent
          </button>
        )}
      </Section>

      <Section title="Add a widget">
        <div className="grid grid-cols-2 gap-2">
          {WIDGET_TYPES.map((type) => {
            const meta = WIDGET_META[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => addWidget(type)}
                className="flex items-center gap-2 rounded-md bg-fg/[0.06] px-2.5 py-2 text-left transition-colors hover:bg-fg/[0.11]"
              >
                <meta.icon size={14} strokeWidth={1.75} className="shrink-0 text-accent" />
                <span className="truncate">{meta.title}</span>
              </button>
            )
          })}
        </div>
      </Section>

      <button
        type="button"
        onClick={resetLayout}
        className="mt-auto flex items-center justify-center gap-2 rounded-md py-1.5 text-muted transition-colors hover:text-fg"
      >
        <RotateCcw size={13} strokeWidth={1.75} />
        Reset layout
      </button>
    </aside>
  )
}
