import { useEffect, useRef } from 'react'
import type { WallpaperKind } from '../../../shared/wallpaper'

/**
 * The window-wide wallpaper. Still and animated images are plain <img> (the browser animates GIF/WebP itself);
 * videos are muted and looped, and pause when `paused` is set or the window is hidden so they cost nothing then.
 */
export function WallpaperLayer({ url, kind, paused }: { url: string; kind: WallpaperKind; paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = video.current
    if (!el) return
    const sync = (): void => {
      if (paused || document.hidden) el.pause()
      else void el.play().catch(() => undefined)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [paused, url])

  const cls = 'pointer-events-none absolute inset-0 h-full w-full select-none object-cover'
  if (kind === 'video') {
    return <video ref={video} aria-hidden src={url} crossOrigin="anonymous" muted loop playsInline preload="auto" disablePictureInPicture className={cls} />
  }
  return <img aria-hidden alt="" draggable={false} src={url} crossOrigin={kind === 'animated' ? 'anonymous' : undefined} className={cls} />
}
