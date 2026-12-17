import { AiProviderError, type AiProvider, type ChatRequest, type ProviderStatus } from './AiProvider.ts'

export interface OllamaTimeouts {
  /** Wait for the first reply. Large models take a while to load into memory. */
  firstTokenMs: number
  /** Longest silence allowed while the answer is streaming. */
  idleMs: number
  statusMs: number
}

export const DEFAULT_TIMEOUTS: OllamaTimeouts = { firstTokenMs: 180_000, idleMs: 60_000, statusMs: 2_500 }

const MAX_LINE_CHARS = 1_000_000
const MAX_ANSWER_CHARS = 200_000

/** Talks to a local Ollama server: GET /api/tags and streaming POST /api/chat (NDJSON). */
export class OllamaProvider implements AiProvider {
  readonly id = 'ollama' as const
  private readonly baseUrl: string
  private readonly timeouts: OllamaTimeouts

  constructor(baseUrl: string, timeouts: Partial<OllamaTimeouts> = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.timeouts = { ...DEFAULT_TIMEOUTS, ...timeouts }
  }

  async status(): Promise<ProviderStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(this.timeouts.statusMs) })
      if (!response.ok) return { reachable: false, models: [] }
      const body: unknown = await response.json()
      const list = typeof body === 'object' && body !== null ? (body as { models?: unknown }).models : undefined
      const models = (Array.isArray(list) ? list : [])
        .map((m) => (typeof m === 'object' && m !== null ? (m as { name?: unknown }).name : undefined))
        .filter((n): n is string => typeof n === 'string' && n.length > 0 && n.length <= 200)
      return { reachable: true, models: [...new Set(models)].sort() }
    } catch {
      return { reachable: false, models: [] }
    }
  }

  async *chat(request: ChatRequest): AsyncGenerator<string, void, undefined> {
    const { signal } = request
    if (signal.aborted) return

    // One controller covers both "user pressed Stop" and "the server went silent".
    const controller = new AbortController()
    let timedOut = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const arm = (ms: number): void => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, ms)
    }
    const onAbort = (): void => controller.abort()
    signal.addEventListener('abort', onAbort, { once: true })
    arm(this.timeouts.firstTokenMs)

    try {
      let response: Response
      try {
        response = await fetch(`${this.baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model: request.model,
            messages: request.messages,
            stream: true,
            options: { num_ctx: request.contextSize }
          }),
          signal: controller.signal
        })
      } catch {
        if (signal.aborted) return
        if (timedOut) throw new AiProviderError('timeout', 'The model took too long to start answering.')
        throw new AiProviderError('unreachable', 'Could not reach Ollama.')
      }

      if (!response.ok) {
        const detail = await readErrorText(response)
        if (response.status === 404) {
          throw new AiProviderError('model-missing', `Ollama does not have the model "${request.model}". ${detail}`.trim())
        }
        throw new AiProviderError('http', `Ollama returned an error (${response.status}). ${detail}`.trim())
      }
      if (!response.body) throw new AiProviderError('bad-response', 'Ollama sent an empty reply.')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let total = 0
      let finished = false

      const handleLine = (line: string): string | null => {
        const trimmed = line.trim()
        if (trimmed === '') return null
        let data: unknown
        try {
          data = JSON.parse(trimmed)
        } catch {
          throw new AiProviderError('bad-response', 'Ollama sent a reply NEXUS could not read.')
        }
        if (typeof data !== 'object' || data === null) throw new AiProviderError('bad-response', 'Ollama sent a reply NEXUS could not read.')
        const d = data as { error?: unknown; done?: unknown; message?: { content?: unknown } }
        if (typeof d.error === 'string') {
          if (/not found/i.test(d.error)) throw new AiProviderError('model-missing', d.error.slice(0, 300))
          throw new AiProviderError('http', d.error.slice(0, 300))
        }
        if (d.done === true) finished = true
        const piece = d.message?.content
        return typeof piece === 'string' && piece.length > 0 ? piece : null
      }

      try {
        while (!finished) {
          let chunk: ReadableStreamReadResult<Uint8Array>
          try {
            chunk = await reader.read()
          } catch {
            if (signal.aborted) return
            if (timedOut) throw new AiProviderError('timeout', 'The model stopped responding.')
            throw new AiProviderError('unreachable', 'The connection to Ollama was lost.')
          }
          if (chunk.done) break
          arm(this.timeouts.idleMs)
          buffer += decoder.decode(chunk.value, { stream: true })

          let newline = buffer.indexOf('\n')
          while (newline >= 0) {
            const piece = handleLine(buffer.slice(0, newline))
            buffer = buffer.slice(newline + 1)
            if (piece !== null) {
              total += piece.length
              if (total > MAX_ANSWER_CHARS) throw new AiProviderError('too-long', 'The answer became unreasonably long and was stopped.')
              yield piece
            }
            if (finished) return
            newline = buffer.indexOf('\n')
          }
          if (buffer.length > MAX_LINE_CHARS) throw new AiProviderError('bad-response', 'Ollama sent a reply that was too large.')
        }
        // The stream may end without a trailing newline.
        if (!finished && buffer.trim() !== '') {
          const piece = handleLine(buffer)
          if (piece !== null) yield piece
        }
      } finally {
        controller.abort()
        void reader.cancel().catch(() => undefined)
      }
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
    }
  }
}

async function readErrorText(response: Response): Promise<string> {
  try {
    const text = (await response.text()).slice(0, 400)
    try {
      const parsed: unknown = JSON.parse(text)
      if (typeof parsed === 'object' && parsed !== null && typeof (parsed as { error?: unknown }).error === 'string') {
        return (parsed as { error: string }).error
      }
    } catch {
      /* not JSON */
    }
    return text
  } catch {
    return ''
  }
}
