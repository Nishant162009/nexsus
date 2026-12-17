import { useState } from 'react'
import { Check, X } from 'lucide-react'
import type { TodoData, TodoItem } from '../../shared/settings'
import { cn } from '@/lib/cn'
import { newId } from '@/lib/theme'
import { useSettings } from '@/stores/settingsStore'

export function TodoWidget({ id, data }: { id: string; data: TodoData }) {
  const [text, setText] = useState('')
  const save = (items: TodoItem[]): void => useSettings.getState().setWidgetData(id, { items })
  const open = data.items.filter((i) => !i.done).length

  return (
    <div className="flex h-full flex-col p-3">
      <input
        type="text"
        spellCheck={false}
        maxLength={500}
        placeholder="Add a task, then press Enter"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && text.trim() && data.items.length < 200) {
            save([{ id: newId(), text: text.trim(), done: false }, ...data.items])
            setText('')
          }
        }}
        className="h-8 shrink-0 select-text rounded-md bg-fg/[0.06] px-2.5 text-fg outline-none placeholder:text-muted focus:ring-1 focus:ring-accent/60"
      />
      <ul className="mt-2 flex-1 overflow-y-auto">
        {data.items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-fg/[0.05]">
            <button
              type="button"
              role="checkbox"
              aria-checked={item.done}
              aria-label={item.text}
              onClick={() => save(data.items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
              className={cn(
                'grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors',
                item.done ? 'border-accent bg-accent text-accent-fg' : 'border-muted/60 hover:border-fg'
              )}
            >
              {item.done && <Check size={11} strokeWidth={3} />}
            </button>
            <span className={cn('min-w-0 flex-1 break-words', item.done && 'text-muted line-through')}>{item.text}</span>
            <button
              type="button"
              aria-label="Delete task"
              onClick={() => save(data.items.filter((i) => i.id !== item.id))}
              className="grid h-5 w-5 shrink-0 place-items-center rounded text-muted opacity-0 hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
            >
              <X size={12} strokeWidth={2} />
            </button>
          </li>
        ))}
      </ul>
      {data.items.length > 0 && <p className="mt-1 text-[12px] text-muted">{open} left</p>}
    </div>
  )
}
