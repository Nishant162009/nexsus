import type { BrowserCore } from '../browser'
import type { AiService } from '../ai/AiService'
import { IPC } from '../../shared/ipc'
import { handleSecure } from '../security/ipcGuard'
import { registerAiIpc } from './aiIpc'
import { registerAppIpc } from './appIpc'
import { registerAppearanceIpc, type AppearanceServices } from './appearanceIpc'
import { registerBrowserIpc } from './browserIpc'
import type { AppLock } from '../services/appLock'
import type { NetworkMonitor } from '../services/network'
import { registerUpdateIpc } from './updateIpc'
import type { UpdateService } from '../services/updater'
import { registerExternalIpc } from './externalIpc'
import { ExternalBrowsers } from '../services/externalBrowsers'
import { registerLibraryIpc, type LibraryServices } from './libraryIpc'

export function registerAllIpc(core: BrowserCore, appearance: AppearanceServices, library: Omit<LibraryServices, 'core'>, ai: AiService, updates: UpdateService, network: NetworkMonitor, lock: AppLock): void {
  registerAppIpc()
  registerBrowserIpc(core)
  registerAppearanceIpc(appearance)
  registerLibraryIpc({ ...library, core })
  registerAiIpc(ai)
  handleSecure(IPC.lock.getState, () => lock.state())
  handleSecure(IPC.lock.unlock, () => lock.unlock())
  handleSecure(IPC.lock.lockNow, () => lock.lockNow())
  handleSecure(IPC.network.getState, () => network.online)
  registerUpdateIpc(updates)
  registerExternalIpc(core, new ExternalBrowsers())
}
