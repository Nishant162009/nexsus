import { app, dialog, nativeImage, protocol, type BrowserWindow } from 'electron'
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { open, rm, stat, writeFile, copyFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { MAX_BYTES, WALLPAPER_SCHEME, parseRange, sniffWallpaper, type WallpaperInfo } from '../../shared/wallpaper'

const MAX_WIDTH = 1920
const MEDIA_TYPES: Record<string, string> = { gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' }

/**
 * Must run before the app is ready. "standard + secure + stream" lets <video> load and seek; "corsEnabled" lets the
 * interface read a frame to pick theme colours. The scheme is only registered on the interface's own session,
 * so websites cannot request it.
 */
export function registerWallpaperScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: WALLPAPER_SCHEME, privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }
  ])
}

/**
 * Wallpaper handling stays in the main process. The picked file is checked by its real content (not its name):
 * - still images (JPG/PNG) are decoded, downscaled and re-encoded as a JPEG, and handed over as a data URL;
 * - animated images (GIF/WebP) and videos (MP4/WebM) are copied unchanged into the user-data folder and streamed
 *   to the interface through the nexus-wallpaper:// protocol, with range support so videos can loop and seek.
 * The interface never gets file access.
 */
export class WallpaperService {
  private readonly dir = app.getPath('userData')
  private readonly still = join(this.dir, 'wallpaper.jpg')

  private mediaPath(ext: string): string {
    return join(this.dir, `wallpaper-media.${ext}`)
  }

  private findMedia(): { path: string; mime: string; ext: string } | null {
    for (const [ext, mime] of Object.entries(MEDIA_TYPES)) {
      const path = this.mediaPath(ext)
      try {
        if (statSync(path).isFile()) return { path, mime, ext }
      } catch {
        /* not there */
      }
    }
    return null
  }

  registerProtocol(): void {
    protocol.handle(WALLPAPER_SCHEME, async (request) => {
      const headers: Record<string, string> = { 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
      const media = new URL(request.url).hostname === 'media' ? this.findMedia() : null
      if (!media) return new Response('Not found', { status: 404 })
      try {
        const { size } = await stat(media.path)
        headers['Content-Type'] = media.mime
        const range = parseRange(request.headers.get('range'), size)
        if (range === 'invalid') return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } })
        const [start, end] = range ? [range.start, range.end] : [0, size - 1]
        const body = Readable.toWeb(createReadStream(media.path, { start, end })) as unknown as ReadableStream
        headers['Content-Length'] = String(end - start + 1)
        if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
        return new Response(body, { status: range ? 206 : 200, headers })
      } catch {
        return new Response('Not found', { status: 404 })
      }
    })
  }

  get(): WallpaperInfo | null {
    const media = this.findMedia()
    if (media) {
      const version = Math.round(statSync(media.path).mtimeMs)
      return { kind: media.mime.startsWith('video/') ? 'video' : 'animated', url: `${WALLPAPER_SCHEME}://media/wallpaper.${media.ext}?v=${version}` }
    }
    try {
      return { kind: 'image', url: `data:image/jpeg;base64,${readFileSync(this.still).toString('base64')}` }
    } catch {
      return null
    }
  }

  async pick(win: BrowserWindow): Promise<WallpaperInfo | null> {
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose a wallpaper',
      properties: ['openFile'],
      filters: [
        { name: 'Images, animated images and videos', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'webm'] },
        { name: 'Images (JPG, PNG)', extensions: ['jpg', 'jpeg', 'png'] },
        { name: 'Animated images (GIF, WebP)', extensions: ['gif', 'webp'] },
        { name: 'Videos (MP4, WebM)', extensions: ['mp4', 'webm'] }
      ]
    })
    const path = result.filePaths[0]
    if (result.canceled || !path) return null

    const handle = await open(path, 'r')
    let head: Buffer
    try {
      head = Buffer.alloc(16)
      await handle.read(head, 0, 16, 0)
    } finally {
      await handle.close()
    }
    const kind = sniffWallpaper(head)
    if (!kind) throw new Error('Unsupported file')
    if ((await stat(path)).size > MAX_BYTES[kind.kind]) throw new Error('File is too large')

    // Prepare the new file first, so a bad file never costs the user their current wallpaper.
    // IMPORTANT: clearStored() deliberately does not remove the staging file. The previous
    // implementation called clear() here, which deleted wallpaper-incoming.tmp immediately
    // before trying to rename it, causing ENOENT.
    const staged = join(this.dir, 'wallpaper-incoming.tmp')

    if (kind.kind === 'image') {
      let image = nativeImage.createFromPath(path)
      if (image.isEmpty()) throw new Error('Unsupported image')
      if (image.getSize().width > MAX_WIDTH) image = image.resize({ width: MAX_WIDTH, quality: 'best' })
      const jpeg = image.toJPEG(88)

      await rm(staged, { force: true })
      await writeFile(staged, jpeg)
      await this.clearStored()
      await rename(staged, this.still)
    } else {
      await rm(staged, { force: true })
      await copyFile(path, staged)
      await this.clearStored()
      await rename(staged, this.mediaPath(kind.ext))
    }

    return this.get()
  }

  /**
   * Removes the currently stored wallpaper files, but leaves the incoming staging
   * file alone. Use this from pick() after the replacement has been prepared.
   */
  private async clearStored(): Promise<void> {
    await rm(this.still, { force: true })
    for (const ext of Object.keys(MEDIA_TYPES)) {
      await rm(this.mediaPath(ext), { force: true })
    }
  }

  /**
   * Clears the wallpaper and any leftover staging file.
   */
  async clear(): Promise<void> {
    await this.clearStored()
    await rm(join(this.dir, 'wallpaper-incoming.tmp'), { force: true })
  }
}
