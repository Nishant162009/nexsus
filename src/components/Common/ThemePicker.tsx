import { cn } from '@/lib/cn'
import { resolveMode } from '@/lib/theme'
import { useSettings } from '@/stores/settingsStore'
import { PRESETS, buildPresetTheme } from '../../../shared/themes'

/** The colour themes. `compact` shows small round swatches (for the homepage panel), otherwise preview cards. */
export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const appearance = useSettings((s) => s.settings.appearance)
  const setPreset = useSettings((s) => s.setPreset)
  const mode = resolveMode(appearance.themeMode)
  const followsWallpaper = appearance.palette !== null

  return (
    <div>
      <div role="radiogroup" aria-label="Colour theme" className={compact ? 'flex flex-wrap gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
        {PRESETS.map((preset) => {
          const t = buildPresetTheme(preset, null, mode)
          const selected = !followsWallpaper && appearance.preset === preset.id
          const swatch = { background: `radial-gradient(70% 90% at 20% 20%, ${preset.scene.washA}aa, transparent 70%), radial-gradient(70% 90% at 90% 90%, ${preset.scene.washB}99, transparent 70%), ${t.bg0}` }
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={preset.name}
              title={preset.name}
              onClick={() => setPreset(preset.id)}
              className={cn(
                'transition-transform hover:scale-[1.03]',
                compact ? 'h-8 w-8 rounded-full border-2' : 'overflow-hidden rounded-xl border-2 text-left',
                selected ? 'border-fg' : 'border-glass-line'
              )}
              style={compact ? swatch : undefined}
            >
              {compact ? (
                <span className="block h-full w-full rounded-full" style={{ background: `radial-gradient(circle at 70% 70%, ${t.accent} 0 28%, transparent 30%)` }} />
              ) : (
                <>
                  <span className="relative block h-14 w-full" style={swatch}>
                    <span className="absolute bottom-2 right-2 h-4 w-4 rounded-full" style={{ background: t.accent }} />
                    <span className="absolute bottom-2 left-2 h-2 w-10 rounded-full" style={{ background: t.fg, opacity: 0.5 }} />
                  </span>
                  <span className="block bg-fg/[0.05] px-2.5 py-1.5 text-[12px]">{preset.name}</span>
                </>
              )}
            </button>
          )
        })}
      </div>
      {followsWallpaper && <p className="mt-2 text-[12px] text-muted">Colours currently follow your wallpaper. Choosing a theme switches back to theme colours.</p>}
    </div>
  )
}
