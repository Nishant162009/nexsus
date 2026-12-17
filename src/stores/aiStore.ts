import { create } from 'zustand'
import { QUICK_ACTIONS, type AiContextRequest, type AiEvent, type AiStatus } from '../../shared/ai'

/** One bubble in the conversation. */
export interface ChatItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** What a question was about, e.g. "Page: Example". */
  contextLabel?: string
  /** Assistant only: what the model was given, in words. */
  note?: string
  pending?: boolean
  stopped?: boolean
  error?: string
}

export type ContextChoice = 'page' | 'selection' | 'tabs' | 'none'

interface AiState {
  items: ChatItem[]
  status: AiStatus | null
  statusLoading: boolean
  /** Request being answered, if any. */
  activeRequest: string | null
  context: ContextChoice
  tabIds: string[]
  setContext: (choice: ContextChoice) => void
  toggleTab: (tabId: string) => void
  loadHistory: () => Promise<void>
  refreshStatus: () => Promise<void>
  ask: (text: string, context?: AiContextRequest) => void
  askQuickAction: (id: string) => void
  cancel: () => void
  clear: () => Promise<void>
  handleEvent: (event: AiEvent) => void
}

const MAX_TABS = 5
const newRequestId = (): string => `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const useAiStore = create<AiState>((set, get) => ({
  items: [],
  status: null,
  statusLoading: false,
  activeRequest: null,
  context: 'page',
  tabIds: [],

  setContext: (context) => set({ context }),

  toggleTab: (tabId) =>
    set((s) => {
      if (s.tabIds.includes(tabId)) return { tabIds: s.tabIds.filter((id) => id !== tabId) }
      return s.tabIds.length >= MAX_TABS ? s : { tabIds: [...s.tabIds, tabId] }
    }),

  loadHistory: async () => {
    const history = await window.nexus.ai.getHistory()
    // Do not clobber a conversation that is already on screen.
    if (get().items.length > 0) return
    set({ items: history.map((m) => ({ id: m.id, role: m.role, content: m.content, ...(m.contextLabel ? { contextLabel: m.contextLabel } : {}) })) })
  },

  refreshStatus: async () => {
    set({ statusLoading: true })
    try {
      set({ status: await window.nexus.ai.getStatus() })
    } catch {
      set({ status: null })
    } finally {
      set({ statusLoading: false })
    }
  },

  ask: (text, override) => {
    const question = text.trim()
    const s = get()
    if (question === '' || s.activeRequest) return
    const context: AiContextRequest = override ?? (s.context === 'tabs' ? { kind: 'tabs', tabIds: s.tabIds } : { kind: s.context })
    const requestId = newRequestId()
    const label = context.kind === 'page' ? 'This page' : context.kind === 'selection' ? 'Selected text' : context.kind === 'tabs' ? `${context.tabIds.length} tab(s)` : undefined
    set({
      activeRequest: requestId,
      items: [
        ...s.items,
        { id: `${requestId}u`, role: 'user', content: question, ...(label ? { contextLabel: label } : {}) },
        { id: requestId, role: 'assistant', content: '', pending: true }
      ]
    })
    window.nexus.ai.send({ requestId, text: question, context }).catch(() => {
      get().handleEvent({ requestId, type: 'error', message: 'NEXUS could not send that question.' })
    })
  },

  askQuickAction: (id) => {
    const action = QUICK_ACTIONS.find((a) => a.id === id)
    if (action) get().ask(action.prompt, { kind: action.context })
  },

  cancel: () => {
    const id = get().activeRequest
    if (id) void window.nexus.ai.cancel(id)
  },

  clear: async () => {
    get().cancel()
    await window.nexus.ai.clearHistory()
    set({ items: [], activeRequest: null })
  },

  handleEvent: (event) => {
    const patch = (fn: (item: ChatItem) => ChatItem): void =>
      set((s) => ({ items: s.items.map((i) => (i.id === event.requestId ? fn(i) : i)) }))
    switch (event.type) {
      case 'start':
        patch((i) => ({ ...i, note: event.note }))
        break
      case 'token':
        patch((i) => ({ ...i, content: i.content + event.text }))
        break
      case 'done':
        patch((i) => ({ ...i, pending: false }))
        break
      case 'cancelled':
        patch((i) => ({ ...i, pending: false, stopped: true }))
        break
      case 'error':
        patch((i) => ({ ...i, pending: false, error: event.message }))
        break
    }
    if (event.type !== 'start' && event.type !== 'token' && get().activeRequest === event.requestId) set({ activeRequest: null })
  }
}))
