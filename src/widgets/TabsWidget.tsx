import { Favicon } from '@/components/Common/Favicon'
import { useBrowserStore, useTabs } from '@/stores/browserStore'

export function TabsWidget() {
  const workspaceId = useBrowserStore((s) => s.snapshot?.activeWorkspaceId)
  const tabs = useTabs().filter((t) => t.url !== '' && t.workspaceId === workspaceId)
  const activeId = useBrowserStore((s) => s.snapshot?.activeTabId)

  return (
    <div className="flex h-full flex-col p-2">
      {tabs.length === 0 ? (
        <p className="m-auto px-3 text-center text-muted">Pages you open will show up here.</p>
      ) : (
        <ul className="flex-1 overflow-y-auto">
          {tabs.map((tab) => (
            <li key={tab.id}>
              <button
                type="button"
                title={tab.url}
                aria-current={tab.id === activeId ? 'true' : undefined}
                onClick={() => void window.nexus.browser.activateTab(tab.id)}
                className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-fg/[0.07]"
              >
                <span className="grid h-4 w-4 shrink-0 place-items-center text-muted">
                  <Favicon key={tab.faviconUrl ?? 'none'} url={tab.faviconUrl} />
                </span>
                <span className="min-w-0 flex-1 truncate">{tab.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
