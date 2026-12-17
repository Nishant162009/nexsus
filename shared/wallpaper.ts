/**
 * Wallpaper kinds, file sniffing and HTTP range parsing. Pure functions (no Electron), so they are unit-tested.
 */

export type WallpaperKind = 'image' | 'animated' | 'video'

export interface WallpaperInfo {
  kind: WallpaperKind
  /** A data: URL for still images, a nexus-wallpaper:// URL for animated images and videos. */
  url: string
}

export const WALLPAPER_SCHEME = 'nexus-wallpaper'

export const MAX_BYTES: Record<WallpaperKind, number> = {
  image: 40 * 1024 * 1024,
  animated: 60 * 1024 * 1024,
  video: 300 * 1024 * 1024
}

export interface Sniffed {
  kind: WallpaperKind
  mime: string
  ext: string
}

const ascii = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to))

/** Decides what a file really is from its first bytes (a renamed file is not trusted by its extension). */
export function sniffWallpaper(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' }
  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === 'PNG') return { kind: 'image', mime: 'image/png', ext: 'png' }
  if (ascii(bytes, 0, 4) === 'GIF8') return { kind: 'animated', mime: 'image/gif', ext: 'gif' }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return { kind: 'animated', mime: 'image/webp', ext: 'webp' }
  if (ascii(bytes, 4, 8) === 'ftyp') return { kind: 'video', mime: 'video/mp4', ext: 'mp4' }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { kind: 'video', mime: 'video/webm', ext: 'webm' }
  return null
}

export interface ByteRange { start: number; end: number }

/**
 * Parses a single "Range: bytes=..." header for a file of `size` bytes.
 * null = no range requested, 'invalid' = cannot be satisfied (answer 416).
 */
export function parseRange(header: string | null, size: number): ByteRange | 'invalid' | null {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '') || size <= 0) return 'invalid'
  let start: number
  let end: number
  if (m[1] === '') {
    const suffix = Number(m[2])
    if (suffix === 0) return 'invalid'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  return start > end || start >= size ? 'invalid' : { start, end }
}
