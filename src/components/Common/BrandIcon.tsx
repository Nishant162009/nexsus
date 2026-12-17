import {
  siBrave, siDuckduckgo, siEcosia, siFirefox, siGoogle, siGooglechrome, siLibrewolf, siOpera, siOperagx,
  siPerplexity, siQwant, siStartpage, siTorbrowser, siVivaldi, type SimpleIcon
} from 'simple-icons'

/** Logos come from the free Simple Icons set. A few brands are not in it, so they get a coloured letter instead. */
const ICONS: Record<string, SimpleIcon> = {
  google: siGoogle, duckduckgo: siDuckduckgo, brave: siBrave, ecosia: siEcosia, startpage: siStartpage, qwant: siQwant, perplexity: siPerplexity,
  chrome: siGooglechrome, firefox: siFirefox, opera: siOpera, operagx: siOperagx, vivaldi: siVivaldi, librewolf: siLibrewolf, tor: siTorbrowser
}
const LETTERS: Record<string, { letter: string; hex: string }> = {
  bing: { letter: 'b', hex: '008373' },
  yahoo: { letter: 'y!', hex: '6001D2' },
  edge: { letter: 'e', hex: '0078D7' }
}

/** Very dark brand colours (Qwant, Ecosia green on dark...) would vanish on a dark theme, so they sit on a light tile. */
export function BrandIcon({ id, size = 22 }: { id: string; size?: number }) {
  const icon = ICONS[id]
  const letter = LETTERS[id]
  const tile = { width: size + 12, height: size + 12 }
  if (icon) {
    return (
      <span aria-hidden className="grid shrink-0 place-items-center rounded-lg bg-white/90" style={tile}>
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <path d={icon.path} fill={`#${icon.hex}`} />
        </svg>
      </span>
    )
  }
  if (letter) {
    return (
      <span aria-hidden className="grid shrink-0 place-items-center rounded-lg font-bold text-white" style={{ ...tile, background: `#${letter.hex}`, fontSize: size * 0.7 }}>
        {letter.letter}
      </span>
    )
  }
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-lg bg-fg/[0.12] text-muted" style={tile}>?</span>
}
