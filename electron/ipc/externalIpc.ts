import { IPC } from '../../shared/ipc'
import type { BrowserCore } from '../browser'
import { handleSecure } from '../security/ipcGuard'
import type { ExternalBrowsers } from '../services/externalBrowsers'

export function registerExternalIpc(core: BrowserCore, external: ExternalBrowsers): void {
  handleSecure(IPC.externalBrowsers.list, () => external.list(true))
  // Opens the page of the active tab; the interface does not get to choose the address.
  handleSecure(IPC.externalBrowsers.open, (_e, id: unknown) => external.open(id, core.tabs.activeSiteContext()?.url ?? null))
}
