import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { basename, isAbsolute, join, parse, resolve, sep } from 'node:path'
import { app, shell, type DownloadItem, type Session } from 'electron'
import type { DownloadRepo } from '../../database'
import { isRiskyFilename, sanitizeFilename } from '../../shared/downloads'
import type { DownloadItemState } from '../../shared/library'
import type { SettingsStore } from './settingsStore'

interface Entry {
  state: DownloadItemState
  /** Present only while the download is running in this session. */
  item: DownloadItem | null
}

/**
 * Tracks every download from every workspace session.
 * Safety rules: server-supplied names are sanitized, files never leave the chosen folder, nothing is
 * ever opened automatically, and executable/script types need explicit confirmation to open.
 */
export class DownloadManager {
  onChange: (items: DownloadItemState[]) => void = () => undefined

  private readonly entries = new Map<string, Entry>()
  private readonly attached = new WeakSet<Session>()
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly repo: DownloadRepo,
    private readonly settings: SettingsStore
  ) {
    for (const state of repo.list()) this.entries.set(state.id, { state, item: null })
  }

  /** Downloads from a private session are listed while NEXUS runs but never saved to the database. */
  attach(ses: Session, isPrivate = false): void {
    if (this.attached.has(ses)) return
    this.attached.add(ses)
    ses.on('will-download', (_event, item) => this.track(item, isPrivate))
  }

  list(): DownloadItemState[] {
    return [...this.entries.values()].map((e) => ({ ...e.state })).sort((a, b) => b.startedAt - a.startedAt).slice(0, 100)
  }

  pause(id: string): void {
    this.entries.get(id)?.item?.pause()
  }

  resume(id: string): void {
    const item = this.entries.get(id)?.item
    if (item?.canResume()) item.resume()
  }

  cancel(id: string): void {
    this.entries.get(id)?.item?.cancel()
  }

  async open(id: string, confirmedRisky: boolean): Promise<boolean> {
    const entry = this.entries.get(id)
    if (!entry || entry.state.state !== 'completed' || !entry.state.path) return false
    if (entry.state.risky && !confirmedRisky) throw new Error('This file type needs confirmation before it is opened.')
    if (!existsSync(entry.state.path)) return false
    return (await shell.openPath(entry.state.path)) === ''
  }

  showInFolder(id: string): void {
    const entry = this.entries.get(id)
    if (entry?.state.path && existsSync(entry.state.path)) shell.showItemInFolder(entry.state.path)
  }

  remove(id: string): void {
    const entry = this.entries.get(id)
    if (!entry) return
    entry.item?.cancel()
    this.entries.delete(id)
    this.repo.remove(id)
    this.publishNow()
  }

  clearFinished(): void {
    for (const [id, entry] of this.entries) {
      if (!entry.item && entry.state.state !== 'progressing' && entry.state.state !== 'paused') this.entries.delete(id)
    }
    this.repo.clearFinished()
    this.publishNow()
  }

  // ---------- internals ----------

  private downloadDir(): string {
    const folder = this.settings.get().browser.downloads.folder
    const dir = folder && isAbsolute(folder) && existsSync(folder) ? folder : app.getPath('downloads')
    try {
      mkdirSync(dir, { recursive: true })
    } catch {
      /* the save will fail visibly if the folder is unusable */
    }
    return dir
  }

  private uniquePath(dir: string, filename: string): string {
    const { name, ext } = parse(filename)
    let candidate = join(dir, filename)
    for (let n = 1; existsSync(candidate); n++) candidate = join(dir, `${name} (${n})${ext}`)
    // Defence in depth: the result must stay inside the download folder.
    return resolve(candidate).startsWith(resolve(dir) + sep) ? candidate : join(dir, 'download')
  }

  private track(item: DownloadItem, isPrivate: boolean): void {
    const cfg = this.settings.get().browser.downloads
    const dir = this.downloadDir()
    const filename = sanitizeFilename(item.getFilename())

    if (cfg.askWhere) item.setSaveDialogOptions({ title: 'Save file', defaultPath: join(dir, filename) })
    else item.setSavePath(this.uniquePath(dir, filename))

    const entry: Entry = {
      item,
      state: {
        id: randomUUID(),
        url: item.getURL().slice(0, 2048),
        filename,
        path: cfg.askWhere ? '' : item.getSavePath(),
        totalBytes: item.getTotalBytes(),
        receivedBytes: 0,
        state: 'progressing',
        risky: isRiskyFilename(filename),
        startedAt: Date.now()
      }
    }
    this.entries.set(entry.state.id, entry)
    if (!isPrivate) this.repo.upsert(entry.state)

    const refresh = (): void => {
      const path = item.getSavePath()
      if (path) {
        entry.state.path = path
        entry.state.filename = basename(path)
        entry.state.risky = isRiskyFilename(entry.state.filename)
      }
      entry.state.receivedBytes = item.getReceivedBytes()
      entry.state.totalBytes = item.getTotalBytes()
    }

    item.on('updated', (_event, state) => {
      refresh()
      entry.state.state = state === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progressing'
      this.publishSoon()
    })

    item.once('done', (_event, state) => {
      refresh()
      entry.state.state = state
      entry.item = null
      if (!isPrivate) this.repo.upsert(entry.state)
      this.publishNow()
    })

    this.publishNow()
  }

  private publishSoon(): void {
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      this.onChange(this.list())
    }, 250)
  }

  private publishNow(): void {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.onChange(this.list())
  }
}
