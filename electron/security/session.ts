import { session } from 'electron'

/**
 * Deny-by-default permissions for the default session (which only hosts the NEXUS UI).
 * Website sessions (Phase 2) will use isolated partitions with a per-site permission prompt.
 */
export function applySessionSecurity(): void {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
}
