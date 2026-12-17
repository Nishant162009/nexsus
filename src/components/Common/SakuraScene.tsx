import { useMemo } from 'react'

/** Small deterministic random generator so the petals sit in the same places on every start. */
function rng(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PIECES = 20

/**
 * The built-in background when there is no wallpaper: a soft sakura and matcha wash with slowly falling
 * petals and a few matcha leaves. Pure CSS transforms (cheap), still when reduced motion is requested,
 * and paused whenever the homepage is not on screen.
 */
export function SakuraScene({ animated, paused }: { animated: boolean; paused: boolean }) {
  const pieces = useMemo(() => {
    const r = rng(345)
    return Array.from({ length: PIECES }, (_, i) => {
      const size = 10 + r() * 16
      return {
        leaf: i % 5 === 4,
        style: {
          '--x': `${(r() * 100).toFixed(1)}%`,
          '--s': `${size.toFixed(1)}px`,
          '--o': (0.35 + r() * 0.45).toFixed(2),
          '--d': `${(26 + r() * 26).toFixed(1)}s`,
          '--delay': `-${(r() * 52).toFixed(1)}s`,
          '--sway': `${(r() * 160 - 80).toFixed(0)}px`
        } as React.CSSProperties
      }
    })
  }, [])

  return (
    <div aria-hidden className="scene" data-paused={paused} data-still={!animated}>
      <div className="scene-wash" />
      {pieces.map((p, i) => <span key={i} className={p.leaf ? 'petal leaf' : 'petal'} style={p.style} />)}
    </div>
  )
}
