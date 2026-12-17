import { useEffect, useState } from 'react'
import type { GreetingData } from '../../shared/settings'
import { useSettings } from '@/stores/settingsStore'

function partOfDay(hour: number): string {
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 22) return 'Good evening'
  return 'Good night'
}

export function GreetingWidget({ id, data, variant }: { id: string; data: GreetingData; variant: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const compact = variant === 'compact'
  const font = compact ? 'text-[15px] font-medium' : 'font-display text-[24px] font-light leading-tight tracking-tight'
  // One line: "Good morning, <name>". The name is typed right where it shows, so it never appears twice.
  return (
    <div className="flex h-full flex-col justify-center px-5">
      <div className={`flex flex-wrap items-baseline gap-x-1 ${font}`}>
        <span>{partOfDay(now.getHours())},</span>
        <input
          aria-label="Your name"
          type="text"
          spellCheck={false}
          maxLength={40}
          placeholder="your name"
          value={data.name}
          onChange={(e) => useSettings.getState().setWidgetData(id, { name: e.target.value })}
          style={{ width: `${Math.max(data.name.length, 9) + 1}ch`, maxWidth: '100%' }}
          className="select-text bg-transparent text-accent outline-none placeholder:text-muted/60"
        />
      </div>
    </div>
  )
}
