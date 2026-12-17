import { MAX_COMPARE_TABS, type AiEvent, type AiMessage, type AiSendRequest, type AiSettings, type AiStatus } from '../../shared/ai.ts'
import { buildMessages, pageCharBudget, toPageSource, type PageSource, type RawPage } from '../../shared/aiPrompt.ts'
import { AiProviderError, type AiProvider, type ProviderStatus } from './AiProvider.ts'

export interface PageReader {
  /** Reads a tab of the current workspace (null = the active tab). null = nothing readable there. */
  extract(tabId: string | null): Promise<RawPage | null>
}

export interface HistoryStore {
  load(): AiMessage[]
  save(messages: AiMessage[]): void
  clear(): void
}

export interface AiServiceDeps {
  settings: () => AiSettings
  createProvider: (settings: AiSettings) => AiProvider
  pages: PageReader
  store: HistoryStore
  emit: (event: AiEvent) => void
  now?: () => number
  newId?: () => string
}

const MAX_MESSAGES = 60
const MAX_MESSAGE_CHARS = 20_000
const FLUSH_MS = 30
const INSTALL_HINT = 'Install Ollama from ollama.com, start it, then download a model, for example by running "ollama pull llama3.2" in a terminal.'

export function modelInstalled(name: string, models: readonly string[]): boolean {
  return models.includes(name) || models.includes(`${name}:latest`)
}

/**
 * The assistant. Runs in the main process only.
 * - The interface sends a question and a context KIND; this class reads the pages itself.
 * - Page text is placed in the current turn only; chat history keeps just the question and answer.
 * - It has no tools: the only thing it can do with a reply is show it.
 */
export class AiService {
  private readonly deps: AiServiceDeps
  private messages: AiMessage[] | null = null
  private current: { id: string; controller: AbortController } | null = null
  private counter = 0

  constructor(deps: AiServiceDeps) {
    this.deps = deps
  }

  // ---------- status ----------

  async getStatus(): Promise<AiStatus> {
    const settings = this.deps.settings()
    const base = { provider: settings.provider, models: [] as string[], model: settings.model }
    if (!settings.enabled) {
      return { ...base, state: 'disabled', message: 'The AI assistant is turned off. NEXUS does not contact any model while it is off.' }
    }
    const status = await this.deps.createProvider(settings).status()
    return describeStatus(settings, status)
  }

  // ---------- history ----------

  getHistory(): AiMessage[] {
    return this.loadMessages().map((m) => ({ ...m }))
  }

  clearHistory(): void {
    this.cancel()
    this.messages = []
    this.deps.store.clear()
  }

  private loadMessages(): AiMessage[] {
    if (this.messages === null) {
      let loaded: AiMessage[] = []
      try {
        loaded = this.deps.settings().keepHistory ? this.deps.store.load() : []
      } catch {
        loaded = []
      }
      this.messages = loaded.slice(-MAX_MESSAGES)
    }
    return this.messages
  }

  private remember(entries: AiMessage[]): void {
    const all = [...this.loadMessages(), ...entries.map((m) => ({ ...m, content: m.content.slice(0, MAX_MESSAGE_CHARS) }))].slice(-MAX_MESSAGES)
    this.messages = all
    try {
      if (this.deps.settings().keepHistory) this.deps.store.save(all)
      else this.deps.store.clear()
    } catch (error) {
      console.error('Could not save AI history:', error)
    }
  }

  // ---------- asking ----------

  cancel(requestId?: string): void {
    if (this.current && (requestId === undefined || this.current.id === requestId)) this.current.controller.abort()
  }

  /** Resolves when the answer is finished. Never rejects: problems become `error` events. */
  async send(request: AiSendRequest): Promise<void> {
    this.cancel()
    const controller = new AbortController()
    const me = { id: request.requestId, controller }
    this.current = me
    const emit = this.deps.emit
    const id = request.requestId

    let answer = ''
    let pending = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    const flush = (): void => {
      clearTimeout(timer)
      timer = undefined
      if (pending !== '') {
        emit({ requestId: id, type: 'token', text: pending })
        pending = ''
      }
    }

    try {
      const settings = this.deps.settings()
      if (!settings.enabled) return fail(emit, id, 'The AI assistant is turned off. You can turn it on in Settings.')

      const provider = this.deps.createProvider(settings)
      const status = await provider.status()
      if (controller.signal.aborted) return void emit({ requestId: id, type: 'cancelled' })
      const state = describeStatus(settings, status)
      if (state.state !== 'ready') return fail(emit, id, state.message)

      const prepared = await this.prepareContext(request, settings)
      if (typeof prepared === 'string') return fail(emit, id, prepared)
      if (controller.signal.aborted) return void emit({ requestId: id, type: 'cancelled' })

      emit({ requestId: id, type: 'start', note: prepared.note, truncated: prepared.sources.some((s) => s.truncated) })

      const messages = buildMessages({
        history: this.loadMessages(),
        question: request.text,
        sources: prepared.sources,
        contextSize: settings.contextSize
      })

      for await (const piece of provider.chat({ model: state.model, messages, contextSize: settings.contextSize, signal: controller.signal })) {
        answer += piece
        pending += piece
        if (pending.length > 200) flush()
        else timer ??= setTimeout(flush, FLUSH_MS)
      }
      flush()

      const at = (this.deps.now ?? Date.now)()
      const label = prepared.label
      if (controller.signal.aborted) {
        if (answer.trim() !== '') this.remember(this.turn(request.text, label, answer, at))
        return void emit({ requestId: id, type: 'cancelled' })
      }
      this.remember(this.turn(request.text, label, answer, at))
      emit({ requestId: id, type: 'done' })
    } catch (error) {
      flush()
      if (controller.signal.aborted) return void emit({ requestId: id, type: 'cancelled' })
      if (error instanceof AiProviderError) {
        emit({ requestId: id, type: 'error', message: error.message })
      } else {
        console.error('AI request failed:', error)
        emit({ requestId: id, type: 'error', message: 'Something went wrong while asking the model.' })
      }
    } finally {
      clearTimeout(timer)
      if (this.current === me) this.current = null
    }
  }

  private turn(text: string, label: string | undefined, answer: string, at: number): AiMessage[] {
    const n = ++this.counter
    const user: AiMessage = { id: `u${at}-${n}`, role: 'user', content: text, at, ...(label ? { contextLabel: label } : {}) }
    const assistant: AiMessage = { id: `a${at}-${n}`, role: 'assistant', content: answer, at }
    return [user, assistant]
  }

  /** Reads the pages the question is about. Returns an error sentence (string) when it cannot. */
  private async prepareContext(
    request: AiSendRequest,
    settings: AiSettings
  ): Promise<{ sources: PageSource[]; note: string; label: string | undefined } | string> {
    const ctx = request.context
    if (ctx.kind === 'none') return { sources: [], note: 'No page attached.', label: undefined }
    if (!settings.sendPageContent) {
      return 'Reading pages is switched off. Turn on "Let the assistant read pages" in Settings, or ask without a page.'
    }

    if (ctx.kind === 'page' || ctx.kind === 'selection') {
      const raw = await this.deps.pages.extract(null)
      if (!raw) return 'There is no readable web page in the current tab. Open a page first.'
      if (ctx.kind === 'selection' && raw.selection.trim() === '') return 'Nothing is selected on the page. Select some text first.'
      const source = toPageSource(raw, ctx.kind, pageCharBudget(settings.contextSize, 1))
      if (!source) return 'This page has no readable text (it may still be loading, or it is mostly images or video).'
      const lead = ctx.kind === 'selection' ? 'Using your selection on' : 'Reading'
      return {
        sources: [source],
        note: `${lead} "${source.title}"${source.truncated ? ' (long page: part of it was left out)' : ''}`,
        label: `${ctx.kind === 'selection' ? 'Selection' : 'Page'}: ${source.title}`
      }
    }

    const ids = [...new Set(ctx.tabIds)].slice(0, MAX_COMPARE_TABS)
    if (ids.length === 0) return 'Choose at least one tab to read.'
    const budget = pageCharBudget(settings.contextSize, ids.length)
    const sources: PageSource[] = []
    for (const tabId of ids) {
      const raw = await this.deps.pages.extract(tabId)
      const source = raw ? toPageSource(raw, 'page', budget) : null
      if (source) sources.push(source)
    }
    if (sources.length === 0) return 'None of the chosen tabs has readable text. Tabs that have not loaded yet cannot be read.'
    const skipped = ids.length - sources.length
    return {
      sources,
      note: `Reading ${sources.length} tab${sources.length === 1 ? '' : 's'}${skipped > 0 ? ` (${skipped} could not be read)` : ''}${sources.some((s) => s.truncated) ? ', long pages were shortened' : ''}`,
      label: `${sources.length} tab${sources.length === 1 ? '' : 's'}: ${sources.map((s) => s.title).join(' | ').slice(0, 120)}`
    }
  }
}

function fail(emit: (event: AiEvent) => void, requestId: string, message: string): void {
  emit({ requestId, type: 'error', message })
}

function describeStatus(settings: AiSettings, status: ProviderStatus): AiStatus & { model: string } {
  const base = { provider: settings.provider, models: status.models }
  if (!status.reachable) {
    return { ...base, model: settings.model, state: 'not-running', message: `NEXUS cannot reach Ollama at ${settings.ollamaUrl}. ${INSTALL_HINT}` }
  }
  if (status.models.length === 0) {
    return { ...base, model: settings.model, state: 'no-model', message: `Ollama is running but has no models yet. In a terminal, run "ollama pull llama3.2" (about 2 GB), or pick another model from ollama.com/library.` }
  }
  if (settings.model !== '' && !modelInstalled(settings.model, status.models)) {
    return { ...base, model: settings.model, state: 'model-missing', message: `The model "${settings.model}" is not installed. Run "ollama pull ${settings.model}", or choose an installed model in Settings.` }
  }
  const model = settings.model !== '' ? settings.model : (status.models[0] as string)
  return { ...base, model, state: 'ready', message: `Ready. Using ${model}, running on this computer.` }
}
