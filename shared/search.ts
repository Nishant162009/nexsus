export interface SearchEngine { id: string; name: string; template: string }

export const SEARCH_ENGINES: SearchEngine[] = [
  { id: 'duckduckgo', name: 'DuckDuckGo', template: 'https://duckduckgo.com/?q=%s' },
  { id: 'google', name: 'Google', template: 'https://www.google.com/search?q=%s' },
  { id: 'bing', name: 'Bing', template: 'https://www.bing.com/search?q=%s' },
  { id: 'brave', name: 'Brave Search', template: 'https://search.brave.com/search?q=%s' },
  { id: 'ecosia', name: 'Ecosia', template: 'https://www.ecosia.org/search?q=%s' },
  { id: 'startpage', name: 'Startpage', template: 'https://www.startpage.com/do/search?q=%s' },
  { id: 'qwant', name: 'Qwant', template: 'https://www.qwant.com/?q=%s' },
  { id: 'yahoo', name: 'Yahoo', template: 'https://search.yahoo.com/search?p=%s' },
  { id: 'perplexity', name: 'Perplexity', template: 'https://www.perplexity.ai/search?q=%s' }
]

export interface SearchSettings {
  /** An id from SEARCH_ENGINES, or 'custom'. */
  engineId: string
  customTemplate: string
}

/** A custom engine must be an https URL containing %s where the query goes. */
export function isValidSearchTemplate(template: string): boolean {
  if (template.length > 300 || !template.includes('%s')) return false
  try {
    return new URL(template.replace('%s', 'test')).protocol === 'https:'
  } catch {
    return false
  }
}

export function getSearchTemplate(settings: SearchSettings): string {
  if (settings.engineId === 'custom' && isValidSearchTemplate(settings.customTemplate)) return settings.customTemplate
  return (SEARCH_ENGINES.find((e) => e.id === settings.engineId) ?? SEARCH_ENGINES[0]!).template
}
