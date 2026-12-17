import { IPC } from '../../shared/ipc'
import { handleSecure } from '../security/ipcGuard'
import type { UpdateService } from '../services/updater'

export function registerUpdateIpc(updates: UpdateService): void {
  handleSecure(IPC.updates.getState, () => updates.getState())
  handleSecure(IPC.updates.check, () => updates.check(true)) // only the "Check now" button comes through here
  handleSecure(IPC.updates.download, () => updates.download())
  handleSecure(IPC.updates.install, () => updates.install())
}
