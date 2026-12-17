import { Calculator, CalendarDays, Clock, Globe, Hourglass, Quote, Sun, Timer, History as HistoryIcon, Link2, ListTodo, PanelsTopLeft, Search, Star, StickyNote, TrendingUp, type LucideIcon } from 'lucide-react'
import type { WidgetType } from '../../shared/settings'

export const WIDGET_META: Record<WidgetType, { title: string; icon: LucideIcon }> = {
  clock: { title: 'Clock', icon: Clock },
  search: { title: 'Search', icon: Search },
  quicklinks: { title: 'Quick links', icon: Link2 },
  notes: { title: 'Notes', icon: StickyNote },
  todo: { title: 'To-do list', icon: ListTodo },
  tabs: { title: 'Open tabs', icon: PanelsTopLeft },
  bookmarks: { title: 'Bookmarks', icon: Star },
  frequent: { title: 'Frequently visited', icon: TrendingUp },
  recent: { title: 'Recent activity', icon: HistoryIcon },
  greeting: { title: 'Greeting', icon: Sun },
  calendar: { title: 'Calendar', icon: CalendarDays },
  pomodoro: { title: 'Focus timer', icon: Timer },
  countdown: { title: 'Countdown', icon: Hourglass },
  calculator: { title: 'Calculator', icon: Calculator },
  worldclock: { title: 'World clock', icon: Globe },
  quote: { title: 'Daily quote', icon: Quote }
}
