/**
 * AI assistant: settings, chat types and the event protocol shared by main and interface.
 * Pure logic only (unit tested). Files in shared/ run directly under Node's type stripping:
 * explicit .ts imports, `import type`, no enums, no constructor parameter properties.
 */

export const AI_PROVIDERS = ['ollama'] as const
export type AiProviderId = (typeof AI_PROVIDERS)[number]

export const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434'
export const CONTEXT_SIZE_MIN = 2048
export const CONTEXT_SIZE_MAX = 131072
export const CONTEXT_SIZE_DEFAULT = 8192
export const MAX_QUESTION_CHARS = 4000
export const MAX_COMPARE_TABS = 5

export interface AiSettings {
  /** Master switch. When off, NEXUS never contacts any model. */
  enabled: boolean
  provider: AiProviderId
  /** Empty = use the first installed model. */
  model: string
  /** Origin of the Ollama server. Loopback addresses only. */
  ollamaUrl: string
  /** Tokens the model may use (Ollama `num_ctx`). Bigger = longer pages, more memory. */
  contextSize: number
  /** Allow NEXUS to read the text of your pages and give it to the model. */
  sendPageContent: boolean
  /** Keep the chat on disk (this computer only). */
  keepHistory: boolean
}

export function defaultAiSettings(): AiSettings {
  return {
    enabled: true,
    provider: 'ollama',
    model: '',
    ollamaUrl: DEFAULT_OLLAMA_URL,
    contextSize: CONTEXT_SIZE_DEFAULT,
    sendPageContent: true,
    keepHistory: true
  }
}

const LOOPBACK_V4 = /^127(?:\.\d{1,3}){3}$/

/** Accepts only http(s) URLs that point at this computer. Returns the origin, or null. */
export function normalizeOllamaUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (text.length === 0 || text.length > 200) return null
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username !== '' || url.password !== '') return null
  const host = url.hostname.toLowerCase()
  if (host !== 'localhost' && host !== '[::1]' && !LOOPBACK_V4.test(host)) return null
  return url.origin
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

export function sanitizeAiSettings(raw: unknown): AiSettings {
  const base = defaultAiSettings()
  if (!isObj(raw)) return base
  // eslint-disable-next-line no-control-regex
  const model = typeof raw.model === 'string' ? raw.model.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120) : ''
  const size = typeof raw.contextSize === 'number' && Number.isFinite(raw.contextSize) ? Math.round(raw.contextSize) : base.contextSize
  return {
    enabled: raw.enabled !== false,
    provider: typeof raw.provider === 'string' && (AI_PROVIDERS as readonly string[]).includes(raw.provider) ? (raw.provider as AiProviderId) : base.provider,
    model,
    ollamaUrl: normalizeOllamaUrl(raw.ollamaUrl) ?? base.ollamaUrl,
    contextSize: Math.min(CONTEXT_SIZE_MAX, Math.max(CONTEXT_SIZE_MIN, size)),
    sendPageContent: raw.sendPageContent !== false,
    keepHistory: raw.keepHistory !== false
  }
}

// ---------- chat ----------

export type AiRole = 'user' | 'assistant'

export interface AiMessage {
  id: string
  role: AiRole
  content: string
  at: number
  /** Short label of what the question was about, e.g. "Page: Example title". Never the page text itself. */
  contextLabel?: string
}

/** What the interface may ask for. The text itself is always read by the main process. */
export type AiContextRequest =
  | { kind: 'none' }
  | { kind: 'page' }
  | { kind: 'selection' }
  | { kind: 'tabs'; tabIds: string[] }

export interface AiSendRequest {
  /** Chosen by the interface so it can match streamed events to this question. */
  requestId: string
  text: string
  context: AiContextRequest
}

export type AiStatusState = 'disabled' | 'not-running' | 'no-model' | 'model-missing' | 'ready'

export interface AiStatus {
  state: AiStatusState
  provider: AiProviderId
  /** Models installed in the provider. */
  models: string[]
  /** The model that will be used (setting, or the first installed one). */
  model: string
  /** One plain-language sentence the interface can show as it is. */
  message: string
}

export type AiEvent =
  | { requestId: string; type: 'start'; /** What the model was given, in words. */ note: string; truncated: boolean }
  | { requestId: string; type: 'token'; text: string }
  | { requestId: string; type: 'done' }
  | { requestId: string; type: 'cancelled' }
  | { requestId: string; type: 'error'; message: string }

export const REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/

export interface QuickAction {
  id: string
  label: string
  prompt: string
  context: 'page' | 'selection'
}

export const QUICK_ACTIONS: readonly QuickAction[] = [
  { id: 'summarise', label: 'Summarise', context: 'page', prompt: 'Summarise this page. Start with one sentence on what it is, then the key points as a short list.' },
  { id: 'facts', label: 'Key facts', context: 'page', prompt: 'Extract the most important information from this page: names, dates, numbers, decisions, requirements and anything I would need to act on. Use a short list.' },
  { id: 'docs', label: 'Explain docs', context: 'page', prompt: 'Explain this technical documentation in plain language. Say what it is for, the main concepts, and how I would use it, with a short example if the page contains one.' },
  { id: 'explain', label: 'Explain selection', context: 'selection', prompt: 'Explain the selected text in simple terms. If it is technical, define the terms.' }
]

/** History comes from disk: accept only well-formed entries. */
export function sanitizeHistory(raw: unknown): AiMessage[] {
  if (!Array.isArray(raw)) return []
  const out: AiMessage[] = []
  for (const item of raw.slice(-60)) {
    if (!isObj(item)) continue
    const role = item.role
    if ((role !== 'user' && role !== 'assistant') || typeof item.content !== 'string') continue
    out.push({
      id: typeof item.id === 'string' && item.id !== '' ? item.id.slice(0, 64) : `h${out.length}`,
      role,
      content: item.content.slice(0, 20_000),
      at: typeof item.at === 'number' && Number.isFinite(item.at) ? item.at : 0,
      ...(typeof item.contextLabel === 'string' ? { contextLabel: item.contextLabel.slice(0, 200) } : {})
    })
  }
  return out
}
