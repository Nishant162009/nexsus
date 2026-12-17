/**
 * A language-model backend. Lives in the main process only.
 * Deliberately has NO tool or function-calling support: the assistant can only return text,
 * which is what makes a hijacked model (prompt injection from a web page) harmless.
 *
 * Files in electron/ai/ run directly under Node's type stripping in tests: explicit .ts imports,
 * `import type`, no enums, no constructor parameter properties.
 */
import type { AiProviderId } from '../../shared/ai.ts'
import type { ChatTurn } from '../../shared/aiPrompt.ts'

export type AiErrorCode = 'unreachable' | 'model-missing' | 'timeout' | 'bad-response' | 'too-long' | 'http'

export class AiProviderError extends Error {
  readonly code: AiErrorCode
  constructor(code: AiErrorCode, message: string) {
    super(message)
    this.name = 'AiProviderError'
    this.code = code
  }
}

export interface ProviderStatus {
  reachable: boolean
  /** Installed model names. */
  models: string[]
}

export interface ChatRequest {
  model: string
  messages: ChatTurn[]
  /** Context window in tokens. */
  contextSize: number
  signal: AbortSignal
}

export interface AiProvider {
  readonly id: AiProviderId
  /** Never throws: an unreachable server is `{ reachable: false }`. */
  status(): Promise<ProviderStatus>
  /** Yields the answer in pieces. Throws AiProviderError. Stops quietly when `signal` aborts. */
  chat(request: ChatRequest): AsyncGenerator<string, void, undefined>
}
