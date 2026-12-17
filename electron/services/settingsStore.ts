import { app } from 'electron'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultSettings, sanitizeSettings, type NexusSettings } from '../../shared/settings'

/**
 * Small JSON settings file in the user-data folder (atomic write: temp file + rename).
 * Right tool for a few KB of layout/appearance data. SQLite is used for bookmarks and history.
 */
export class SettingsStore {
  private current: NexusSettings
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Called after every change so privacy rules (cookies, DNS) can follow the settings. */
  onChange: (() => void) | null = null
  private readonly file = join(app.getPath('userData'), 'nexus-settings.json')

  constructor() {
    this.current = this.load()
  }

  get(): NexusSettings {
    return this.current
  }

  set(value: unknown): void {
    this.current = sanitizeSettings(value)
    this.onChange?.()
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      this.writeNow()
    }, 300)
  }

  /** Write any pending change immediately (called when NEXUS quits). */
  flush(): void {
    if (!this.timer) return
    clearTimeout(this.timer)
    this.timer = null
    this.writeNow()
  }

  private load(): NexusSettings {
    try {
      return sanitizeSettings(JSON.parse(readFileSync(this.file, 'utf8')))
    } catch {
      return defaultSettings()
    }
  }

  private writeNow(): void {
    try {
      const tmp = `${this.file}.tmp`
      writeFileSync(tmp, JSON.stringify(this.current))
      renameSync(tmp, this.file)
    } catch (error) {
      console.error('Could not save settings:', error)
    }
  }
}
