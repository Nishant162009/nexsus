/** Visual designs a widget can wear. The first entry of each list is the default. */
export interface VariantInfo { id: string; label: string }

export const WIDGET_VARIANTS: Record<string, readonly VariantInfo[]> = {
  clock: [
    { id: 'digital', label: 'Digital' },
    { id: 'big', label: 'Big time' },
    { id: 'minimal', label: 'Minimal' },
    { id: 'analog', label: 'Analog' },
    { id: 'ticks', label: 'Modern dial' },
    { id: 'words', label: 'In words' },
    { id: 'flip', label: 'Flip' },
    { id: 'binary', label: 'Binary' }
  ],
  calendar: [
    { id: 'month', label: 'Month' },
    { id: 'week', label: 'Week strip' },
    { id: 'day', label: 'Day card' }
  ],
  countdown: [
    { id: 'number', label: 'Big number' },
    { id: 'ring', label: 'Ring' },
    { id: 'live', label: 'Live timer' }
  ],
  pomodoro: [
    { id: 'bar', label: 'Bar' },
    { id: 'ring', label: 'Ring' }
  ],
  worldclock: [
    { id: 'list', label: 'List' },
    { id: 'dials', label: 'Dials' }
  ],
  greeting: [
    { id: 'big', label: 'Big' },
    { id: 'compact', label: 'Compact' }
  ],
  quote: [
    { id: 'serif', label: 'Classic' },
    { id: 'bold', label: 'Bold' }
  ]
}

export function variantsOf(type: string): readonly VariantInfo[] {
  return WIDGET_VARIANTS[type] ?? []
}

export function defaultVariant(type: string): string {
  return variantsOf(type)[0]?.id ?? ''
}

/** A stored value if it is a real design for this type, otherwise the type's default. */
export function cleanVariant(type: string, value: unknown): string {
  return typeof value === 'string' && variantsOf(type).some((v) => v.id === value) ? value : defaultVariant(type)
}
