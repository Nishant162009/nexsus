import type { WidgetInstance } from '../../../shared/settings'
import { BookmarksWidget } from '@/widgets/BookmarksWidget'
import { CalculatorWidget } from '@/widgets/CalculatorWidget'
import { CalendarWidget } from '@/widgets/CalendarWidget'
import { ClockWidget } from '@/widgets/ClockWidget'
import { CountdownWidget } from '@/widgets/CountdownWidget'
import { FrequentWidget } from '@/widgets/FrequentWidget'
import { GreetingWidget } from '@/widgets/GreetingWidget'
import { NotesWidget } from '@/widgets/NotesWidget'
import { PomodoroWidget } from '@/widgets/PomodoroWidget'
import { QuickLinksWidget } from '@/widgets/QuickLinksWidget'
import { QuoteWidget } from '@/widgets/QuoteWidget'
import { RecentWidget } from '@/widgets/RecentWidget'
import { SearchWidget } from '@/widgets/SearchWidget'
import { TabsWidget } from '@/widgets/TabsWidget'
import { TodoWidget } from '@/widgets/TodoWidget'
import { WorldClockWidget } from '@/widgets/WorldClockWidget'

/** Adding a widget type = one case here, one entry in shared/settings.ts and one in widgets/meta.ts. */
export function WidgetBody({ widget }: { widget: WidgetInstance }) {
  switch (widget.type) {
    case 'clock': return <ClockWidget variant={widget.variant} data={widget.data} />
    case 'search': return <SearchWidget />
    case 'tabs': return <TabsWidget />
    case 'bookmarks': return <BookmarksWidget />
    case 'frequent': return <FrequentWidget />
    case 'recent': return <RecentWidget />
    case 'notes': return <NotesWidget id={widget.id} data={widget.data} />
    case 'todo': return <TodoWidget id={widget.id} data={widget.data} />
    case 'calendar': return <CalendarWidget variant={widget.variant} />
    case 'calculator': return <CalculatorWidget />
    case 'quote': return <QuoteWidget variant={widget.variant} />
    case 'greeting': return <GreetingWidget id={widget.id} data={widget.data} variant={widget.variant} />
    case 'pomodoro': return <PomodoroWidget id={widget.id} data={widget.data} variant={widget.variant} />
    case 'countdown': return <CountdownWidget id={widget.id} data={widget.data} variant={widget.variant} />
    case 'worldclock': return <WorldClockWidget id={widget.id} data={widget.data} variant={widget.variant} />
    case 'quicklinks': return <QuickLinksWidget id={widget.id} data={widget.data} />
  }
}
