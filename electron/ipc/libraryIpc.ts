import { dialog, session, type BrowserWindow } from 'electron'
import type { Repos } from '../../database'
import { IPC } from '../../shared/ipc'
import { CLEAR_RANGES } from '../../shared/library'
import type { BrowserCore } from '../browser'
import { handleSecure } from '../security/ipcGuard'
import type { DownloadManager } from '../services/downloadManager'
import type { ExtensionManager } from '../services/extensionManager'
import { asBoolean, asInt, asObject, asOneOf, asString } from './validate'

export interface LibraryServices {
  win: BrowserWindow
  repos: Repos
  downloads: DownloadManager
  extensions: ExtensionManager
  core: BrowserCore
}

export function registerLibraryIpc({ win, repos, downloads, extensions, core }: LibraryServices): void {
  // ---- bookmarks ----
  handleSecure(IPC.bookmarks.get, () => repos.bookmarks.list())
  handleSecure(IPC.bookmarks.toggleCurrent, () => { core.tabs.toggleBookmark() })
  handleSecure(IPC.bookmarks.remove, (_e, id: unknown) => {
    repos.bookmarks.remove(asString(id, 100))
    core.publishBookmarks()
  })
  handleSecure(IPC.bookmarks.update, (_e, id: unknown, patch: unknown) => {
    const p = asObject(patch)
    const update: { title?: string; folderId?: string | null } = {}
    if (p.title !== undefined) update.title = asString(p.title, 200)
    if (p.folderId !== undefined) update.folderId = p.folderId === null ? null : asString(p.folderId, 100)
    repos.bookmarks.update(asString(id, 100), update)
    core.publishBookmarks()
  })
  handleSecure(IPC.bookmarks.createFolder, (_e, name: unknown) => {
    repos.bookmarks.createFolder(asString(name, 100))
    core.publishBookmarks()
  })
  handleSecure(IPC.bookmarks.renameFolder, (_e, id: unknown, name: unknown) => {
    repos.bookmarks.renameFolder(asString(id, 100), asString(name, 100))
    core.publishBookmarks()
  })
  handleSecure(IPC.bookmarks.removeFolder, (_e, id: unknown) => {
    repos.bookmarks.removeFolder(asString(id, 100))
    core.publishBookmarks()
  })

  // ---- history ----
  handleSecure(IPC.history.query, (_e, query: unknown) => {
    const q = asObject(query)
    return repos.history.query({
      search: asString(q.search ?? '', 200),
      limit: asInt(q.limit, 1, 500),
      offset: asInt(q.offset ?? 0, 0, 1_000_000)
    })
  })
  handleSecure(IPC.history.remove, (_e, id: unknown) => { repos.history.remove(asInt(id, 0, Number.MAX_SAFE_INTEGER)) })
  handleSecure(IPC.history.clear, (_e, range: unknown) => {
    const r = asOneOf(range, CLEAR_RANGES)
    repos.history.clear(r)
    core.tabs.forgetVisits(null, r === 'all') // only clearing everything also forgets closed tabs
  })
  handleSecure(IPC.history.top, (_e, limit: unknown) => repos.history.top(asInt(limit, 1, 50)))
  handleSecure(IPC.history.recent, (_e, limit: unknown) => repos.history.recent(asInt(limit, 1, 50)))

  // ---- downloads ----
  handleSecure(IPC.downloads.get, () => downloads.list())
  handleSecure(IPC.downloads.pause, (_e, id: unknown) => { downloads.pause(asString(id, 100)) })
  handleSecure(IPC.downloads.resume, (_e, id: unknown) => { downloads.resume(asString(id, 100)) })
  handleSecure(IPC.downloads.cancel, (_e, id: unknown) => { downloads.cancel(asString(id, 100)) })
  handleSecure(IPC.downloads.open, (_e, id: unknown, confirmed: unknown) =>
    downloads.open(asString(id, 100), asBoolean(confirmed))
  )
  handleSecure(IPC.downloads.showInFolder, (_e, id: unknown) => { downloads.showInFolder(asString(id, 100)) })
  handleSecure(IPC.downloads.remove, (_e, id: unknown) => { downloads.remove(asString(id, 100)) })
  handleSecure(IPC.downloads.clearFinished, () => { downloads.clearFinished() })
  handleSecure(IPC.downloads.chooseFolder, async () => {
    const result = await dialog.showOpenDialog(win, { title: 'Choose a download folder', properties: ['openDirectory', 'createDirectory'] })
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  // ---- site data ----
  handleSecure(IPC.data.clearSiteData, () => core.clearSiteData())
  handleSecure(IPC.data.forgetSite, async () => {
    const ctx = core.tabs.activeSiteContext()
    if (!ctx) return
    await core.privacy.forgetSite(session.fromPartition(ctx.partition), ctx.url)
    try {
      core.tabs.forgetVisits(new URL(ctx.url).hostname.toLowerCase().replace(/^www\./, ''))
    } catch {
      /* not a web address */
    }
    core.tabs.reloadQuietly()
  })

  // ---- extensions ----
  handleSecure(IPC.extensions.list, () => extensions.list())
  handleSecure(IPC.extensions.pick, () => extensions.pick(win))
  handleSecure(IPC.extensions.add, (_e, token: unknown) => extensions.add(asString(token, 100)))
  handleSecure(IPC.extensions.remove, (_e, id: unknown) => extensions.remove(asString(id, 100)))
}
