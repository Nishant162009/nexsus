import { IPC } from '../../shared/ipc'
import type { BrowserCore } from '../browser'
import { handleSecure } from '../security/ipcGuard'
import { popupGroupMenu, popupTabMenu } from '../browser/tabMenu'
import { asBoolean, asInt, asNumber, asObject, asRect, asString } from './validate'

export function registerBrowserIpc({ tabs, permissions, win }: BrowserCore): void {
  handleSecure(IPC.browser.getState, () => tabs.snapshot())
  handleSecure(IPC.browser.newTab, () => { tabs.createTab() })
  handleSecure(IPC.browser.closeTab, (_e, id: unknown) => { tabs.closeTab(asString(id, 100)) })
  handleSecure(IPC.browser.activateTab, (_e, id: unknown) => { tabs.activateTab(asString(id, 100)) })
  handleSecure(IPC.browser.navigate, (_e, input: unknown) => { tabs.navigate(asString(input, 4096)) })
  handleSecure(IPC.browser.openUrl, (_e, url: unknown) => { tabs.openUrl(asString(url, 4096)) })
  handleSecure(IPC.browser.back, () => { tabs.back() })
  handleSecure(IPC.browser.forward, () => { tabs.forward() })
  handleSecure(IPC.browser.reload, () => { tabs.reload() })
  handleSecure(IPC.browser.stop, () => { tabs.stop() })
  handleSecure(IPC.browser.setBounds, (_e, rect: unknown) => { tabs.setBounds(asRect(rect)) })
  handleSecure(IPC.browser.resolvePermission, (_e, id: unknown, allow: unknown) => {
    permissions.resolve(asString(id, 100), asBoolean(allow))
  })
  handleSecure(IPC.browser.createWorkspace, (_e, name: unknown, isolated: unknown) => {
    tabs.createWorkspace(asString(name, 100), asBoolean(isolated))
  })
  handleSecure(IPC.browser.openPrivateWorkspace, () => { tabs.openPrivateWorkspace() })
  handleSecure(IPC.browser.renameWorkspace, (_e, id: unknown, name: unknown) => {
    tabs.renameWorkspace(asString(id, 100), asString(name, 100))
  })
  handleSecure(IPC.browser.updateWorkspace, (_e, id: unknown, raw: unknown) => {
    const patch = asObject(raw)
    tabs.updateWorkspace(asString(id, 100), {
      ...(patch.color !== undefined ? { color: asString(patch.color, 16) } : {}),
      ...(patch.icon !== undefined ? { icon: asString(patch.icon, 16) } : {})
    })
  })
  handleSecure(IPC.browser.moveWorkspace, (_e, id: unknown, direction: unknown) => {
    tabs.moveWorkspace(asString(id, 100), asInt(direction, -1, 1) < 0 ? -1 : 1)
  })
  handleSecure(IPC.browser.removeWorkspace, (_e, id: unknown) => { tabs.removeWorkspace(asString(id, 100)) })
  handleSecure(IPC.browser.selectWorkspace, (_e, id: unknown) => { tabs.selectWorkspace(asString(id, 100)) })
  handleSecure(IPC.browser.showTabMenu, (_e, id: unknown) => { popupTabMenu(win, tabs, asString(id, 100)) })
  handleSecure(IPC.browser.showGroupMenu, (_e, id: unknown) => { popupGroupMenu(win, tabs, asString(id, 100)) })
  handleSecure(IPC.browser.renameGroup, (_e, id: unknown, name: unknown) => { tabs.renameGroup(asString(id, 100), asString(name, 100)) })
  handleSecure(IPC.browser.toggleGroup, (_e, id: unknown) => { tabs.toggleGroupCollapsed(asString(id, 100)) })
  handleSecure(IPC.browser.startSplit, () => { tabs.startSplit() })
  handleSecure(IPC.browser.closeSplit, () => { tabs.closeSplit() })
  handleSecure(IPC.browser.setSplitRatio, (_e, ratio: unknown) => { tabs.setSplitRatio(asNumber(ratio, 0, 1)) })
  handleSecure(IPC.browser.setSplitDragging, (_e, dragging: unknown) => { tabs.setSplitDragging(asBoolean(dragging)) })
  handleSecure(IPC.browser.getTabPreview, (_e, id: unknown) => tabs.getPreview(asString(id, 100)))
}
