import { randomUUID } from 'node:crypto'
import type { PermissionKind, PermissionPrompt } from '../../shared/tabs'
import type { PermissionPolicy } from './engine/BrowserEngine'

interface Pending {
  prompt: PermissionPrompt
  resolvers: Array<(allow: boolean) => void>
}

/**
 * Per-site permission decisions.
 * Phase 2: decisions are remembered in memory until NEXUS quits.
 * Phase 3 moves them into the database with a settings page to review/revoke.
 */
export class PermissionManager implements PermissionPolicy {
  onChange: () => void = () => undefined

  private readonly decisions = new Map<string, boolean>()
  private readonly pending = new Map<string, Pending>()

  private key(origin: string, kind: PermissionKind): string {
    return `${origin}\u0000${kind}`
  }

  check(origin: string, kinds: PermissionKind[]): boolean {
    return kinds.length > 0 && kinds.every((kind) => this.decisions.get(this.key(origin, kind)) === true)
  }

  request(viewId: string, origin: string, kinds: PermissionKind[]): Promise<boolean> {
    const known = kinds.map((kind) => this.decisions.get(this.key(origin, kind)))
    if (known.includes(false)) return Promise.resolve(false)
    const unknown = kinds.filter((kind) => !this.decisions.has(this.key(origin, kind)))
    if (unknown.length === 0) return Promise.resolve(true)

    return new Promise<boolean>((resolve) => {
      const signature = unknown.join(',')
      for (const entry of this.pending.values()) {
        if (entry.prompt.tabId === viewId && entry.prompt.origin === origin && entry.prompt.kinds.join(',') === signature) {
          entry.resolvers.push(resolve) // identical prompt already showing
          return
        }
      }
      const id = randomUUID()
      this.pending.set(id, { prompt: { id, tabId: viewId, origin, kinds: unknown }, resolvers: [resolve] })
      this.onChange()
    })
  }

  /** Called when the user clicks Allow or Block. */
  resolve(promptId: string, allow: boolean): void {
    const entry = this.pending.get(promptId)
    if (!entry) return
    this.pending.delete(promptId)
    for (const kind of entry.prompt.kinds) this.decisions.set(this.key(entry.prompt.origin, kind), allow)
    entry.resolvers.forEach((resolve) => resolve(allow))
    this.onChange()
  }

  /** The tab closed or navigated away: deny pending prompts without remembering anything. */
  dropTab(tabId: string): void {
    let changed = false
    for (const [id, entry] of this.pending) {
      if (entry.prompt.tabId !== tabId) continue
      this.pending.delete(id)
      entry.resolvers.forEach((resolve) => resolve(false))
      changed = true
    }
    if (changed) this.onChange()
  }

  prompts(): PermissionPrompt[] {
    return [...this.pending.values()].map((entry) => ({ ...entry.prompt, kinds: [...entry.prompt.kinds] }))
  }
}
