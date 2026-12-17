import { useState } from 'react'
import { RefreshCw } from 'lucide-react'

/** Public-domain sayings, so there is nothing to license and nothing to download. */
const QUOTES: Array<[string, string]> = [
  ['The happiness of your life depends upon the quality of your thoughts.', 'Marcus Aurelius'],
  ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['A journey of a thousand miles begins with a single step.', 'Lao Tzu'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Go confidently in the direction of your dreams.', 'Henry David Thoreau'],
  ['What we think, we become.', 'Buddha'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['The only thing we have to fear is fear itself.', 'Franklin D. Roosevelt'],
  ['No man ever steps in the same river twice.', 'Heraclitus'],
  ['We are what we repeatedly do. Excellence, then, is a habit.', 'Will Durant'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['Knowing yourself is the beginning of all wisdom.', 'Aristotle'],
  ['The best way out is always through.', 'Robert Frost'],
  ['Fall seven times, stand up eight.', 'Japanese proverb'],
  ['Do not wait to strike till the iron is hot; make it hot by striking.', 'W. B. Yeats'],
  ['If you want to go fast, go alone. If you want to go far, go together.', 'African proverb'],
  ['Courage is resistance to fear, mastery of fear, not absence of fear.', 'Mark Twain'],
  ['Nothing is particularly hard if you divide it into small jobs.', 'Henry Ford'],
  ['The obstacle is the way.', 'Marcus Aurelius'],
  ['Every flower must grow through dirt.', 'Proverb']
]

export function QuoteWidget({ variant }: { variant: string }) {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000)
  const [index, setIndex] = useState(dayOfYear % QUOTES.length)
  const [text, author] = QUOTES[index] as [string, string]
  return (
    <div className="group relative flex h-full flex-col justify-center px-5">
      {variant === 'bold' ? (
        <>
          <span aria-hidden className="font-display text-[36px] leading-none text-accent">“</span>
          <p className="-mt-3 text-[15px] font-semibold leading-snug">{text}</p>
          <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-muted">{author}</p>
        </>
      ) : (
        <>
          <p className="font-display text-[16px] font-light leading-snug">“{text}”</p>
          <p className="mt-1.5 text-[12px] text-muted">— {author}</p>
        </>
      )}
      <button
        type="button"
        aria-label="Another quote"
        onClick={() => setIndex((i) => (i + 1) % QUOTES.length)}
        className="absolute bottom-2 right-2 grid h-6 w-6 place-items-center rounded-md text-muted opacity-0 transition-opacity hover:text-fg focus:opacity-100 group-hover:opacity-100"
      >
        <RefreshCw size={12} />
      </button>
    </div>
  )
}
