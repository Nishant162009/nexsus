import type { BrowserWindow } from 'electron'
import type { Repos } from '../../database'
import { sanitizeHistory } from '../../shared/ai'
import { IPC } from '../../shared/ipc'
import type { BrowserCore } from '../browser'
import type { SettingsStore } from '../services/settingsStore'
import { AiService } from './AiService'
import { OllamaProvider } from './OllamaProvider'

const HISTORY_KEY = 'ai-history'

/** Wires the assistant to the real window, settings, database and tabs. */
export function createAiService(win: BrowserWindow, core: BrowserCore, settings: SettingsStore, repos: Repos): AiService {
  return new AiService({
    settings: () => settings.get().ai,
    createProvider: (ai) => new OllamaProvider(ai.ollamaUrl),
    pages: { extract: (tabId) => core.tabs.extractPage(tabId) },
    store: {
      load: () => {
        try {
          const raw = repos.kv.get(HISTORY_KEY)
          return raw ? sanitizeHistory(JSON.parse(raw)) : []
        } catch {
          return []
        }
      },
      save: (messages) => repos.kv.set(HISTORY_KEY, JSON.stringify(messages)),
      clear: () => repos.kv.delete(HISTORY_KEY)
    },
    emit: (event) => {
      if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(IPC.ai.event, event)
    }
  })
}
