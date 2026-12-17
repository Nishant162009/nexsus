import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { isTrustedAppUrl } from './navigation'

/**
 * Register an ipcMain.handle() that refuses any caller that is not the NEXUS interface.
 * All IPC in NEXUS must go through this - never call ipcMain.handle directly.
 */
export function handleSecure<Args extends unknown[], Result>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: Args) => Result | Promise<Result>
): void {
  ipcMain.handle(channel, (event, ...args) => {
    const senderUrl = event.senderFrame?.url
    // Only the top frame of the NEXUS interface may call: never a subframe, never a website.
    if (!senderUrl || event.senderFrame !== event.sender.mainFrame || !isTrustedAppUrl(senderUrl)) {
      throw new Error(`Blocked IPC call to "${channel}" from an untrusted sender`)
    }
    return handler(event, ...(args as Args))
  })
}
