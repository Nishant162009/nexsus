import { randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { dialog, type BrowserWindow, type Session } from 'electron'
import type { ExtensionRepo, ExtensionRow } from '../../database'
import {
  parseManifest, type ExtensionInfo, type ExtensionPickResult, type ExtensionPreview
} from '../../shared/extensions'

/** The part of Electron's `session.extensions` that NEXUS uses (looked up loosely so a missing API fails gracefully). */
interface ExtensionsApi {
  loadExtension(path: string, options?: { allowFileAccess?: boolean }): Promise<{ id: string }>
  removeExtension(id: string): void
}

function extensionsApi(ses: Session): ExtensionsApi | null {
  const api = (ses as unknown as { extensions?: ExtensionsApi }).extensions
  return api && typeof api.loadExtension === 'function' ? api : null
}

const MAX_MANIFEST_BYTES = 1_000_000

/**
 * Loads unpacked Chrome extensions into every browsing session. Electron implements only part of the
 * Chrome extension APIs, so this is an exploration: content scripts and background logic of simple
 * extensions can work; toolbar popups, options pages and the Web Store are not available.
 * Extensions are only ever loaded into website sessions, never into the NEXUS interface.
 */
export class ExtensionManager {
  private readonly sessions = new Set<Session>()
  /** NEXUS extension id -> (session -> Chromium's id for it) */
  private readonly loaded = new Map<string, Map<Session, string>>()
  private readonly errors = new Map<string, string>()
  /** Folders the user picked but has not confirmed yet. The interface never supplies paths itself. */
  private readonly pending = new Map<string, { path: string; preview: ExtensionPreview }>()

  constructor(private readonly repo: ExtensionRepo) {}

  attach(ses: Session): void {
    if (this.sessions.has(ses)) return
    this.sessions.add(ses)
    for (const row of this.repo.list()) void this.loadInto(ses, row)
  }

  list(): ExtensionInfo[] {
    return this.repo.list().map((row) => {
      const error = this.errors.get(row.id) ?? null
      const isLoaded = (this.loaded.get(row.id)?.size ?? 0) > 0
      return {
        id: row.id,
        name: row.name,
        version: row.version,
        path: row.path,
        status: error ? 'failed' : isLoaded ? 'loaded' : 'pending',
        error
      }
    })
  }

  async pick(win: BrowserWindow): Promise<ExtensionPickResult> {
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose an unpacked extension folder',
      properties: ['openDirectory']
    })
    const folder = result.filePaths[0]
    if (result.canceled || !folder) return { kind: 'cancelled' }
    if (this.repo.findByPath(folder)) return { kind: 'error', message: 'This extension is already added.' }

    try {
      const manifestPath = join(folder, 'manifest.json')
      if ((await stat(manifestPath)).size > MAX_MANIFEST_BYTES) return { kind: 'error', message: 'manifest.json is too large.' }
      const parsed = parseManifest(JSON.parse(await readFile(manifestPath, 'utf8')), basename(folder))
      if (!parsed.ok) return { kind: 'error', message: parsed.error }
      const token = randomUUID()
      this.pending.set(token, { path: folder, preview: parsed.preview })
      if (this.pending.size > 5) {
        const oldest = this.pending.keys().next().value
        if (oldest !== undefined) this.pending.delete(oldest)
      }
      return { kind: 'preview', token, folder, preview: parsed.preview }
    } catch {
      return { kind: 'error', message: 'No readable manifest.json was found in that folder.' }
    }
  }

  async add(token: string): Promise<ExtensionInfo[]> {
    const entry = this.pending.get(token)
    if (!entry) throw new Error('That request has expired. Choose the folder again.')
    this.pending.delete(token)
    const row = this.repo.add(entry.path, entry.preview.name, entry.preview.version)
    await Promise.all([...this.sessions].map((ses) => this.loadInto(ses, row)))
    return this.list()
  }

  remove(id: string): ExtensionInfo[] {
    const perSession = this.loaded.get(id)
    if (perSession) {
      for (const [ses, chromeId] of perSession) {
        try {
          extensionsApi(ses)?.removeExtension(chromeId)
        } catch {
          /* already gone */
        }
      }
    }
    this.loaded.delete(id)
    this.errors.delete(id)
    this.repo.remove(id)
    return this.list()
  }

  private async loadInto(ses: Session, row: ExtensionRow): Promise<void> {
    const api = extensionsApi(ses)
    if (!api) {
      this.errors.set(row.id, 'This version of Electron cannot load extensions.')
      return
    }
    try {
      const extension = await api.loadExtension(row.path, { allowFileAccess: false })
      const perSession = this.loaded.get(row.id) ?? new Map<Session, string>()
      perSession.set(ses, extension.id)
      this.loaded.set(row.id, perSession)
      this.errors.delete(row.id)
    } catch (error) {
      this.errors.set(row.id, error instanceof Error ? error.message.slice(0, 200) : 'The extension could not be loaded.')
    }
  }
}
