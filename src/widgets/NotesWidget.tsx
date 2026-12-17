import type { NotesData } from '../../shared/settings'
import { useSettings } from '@/stores/settingsStore'

export function NotesWidget({ id, data }: { id: string; data: NotesData }) {
  return (
    <textarea
      aria-label="Notes"
      spellCheck={false}
      placeholder="Write something down…"
      value={data.text}
      maxLength={20000}
      onChange={(e) => useSettings.getState().setWidgetData(id, { text: e.target.value })}
      className="h-full w-full resize-none select-text bg-transparent p-3.5 leading-relaxed text-fg outline-none placeholder:text-muted"
    />
  )
}
