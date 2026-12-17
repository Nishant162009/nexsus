import { IPC } from '../../shared/ipc'
import { MAX_COMPARE_TABS, MAX_QUESTION_CHARS, REQUEST_ID, type AiContextRequest, type AiSendRequest } from '../../shared/ai'
import type { AiService } from '../ai/AiService'
import { handleSecure } from '../security/ipcGuard'
import { asObject, asOneOf, asString } from './validate'

function asContext(value: unknown): AiContextRequest {
  const c = asObject(value)
  const kind = asOneOf(c.kind, ['none', 'page', 'selection', 'tabs'] as const)
  if (kind !== 'tabs') return { kind }
  if (!Array.isArray(c.tabIds) || c.tabIds.length > MAX_COMPARE_TABS) throw new Error('Invalid argument')
  return { kind, tabIds: c.tabIds.map((id) => asString(id, 100)) }
}

export function registerAiIpc(ai: AiService): void {
  handleSecure(IPC.ai.getStatus, () => ai.getStatus())
  handleSecure(IPC.ai.send, (_e, raw: unknown) => {
    const r = asObject(raw)
    const requestId = asString(r.requestId, 64)
    if (!REQUEST_ID.test(requestId)) throw new Error('Invalid argument')
    const text = asString(r.text, MAX_QUESTION_CHARS).trim()
    if (text === '') throw new Error('Invalid argument')
    const request: AiSendRequest = { requestId, text, context: asContext(r.context) }
    // Answer arrives as events; do not hold the call open for the whole generation.
    void ai.send(request)
  })
  handleSecure(IPC.ai.cancel, (_e, id: unknown) => { ai.cancel(asString(id, 64)) })
  handleSecure(IPC.ai.getHistory, () => ai.getHistory())
  handleSecure(IPC.ai.clearHistory, () => { ai.clearHistory() })
}
