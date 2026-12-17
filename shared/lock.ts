/** App lock (Windows Hello: fingerprint, face or PIN). Pure helpers, so they can be tested without Windows. */

export const LOCK_IDLE_CHOICES = [0, 1, 5, 15, 30, 60] as const // minutes; 0 = never lock for idleness

export interface LockSettings {
  enabled: boolean
  /** Lock after this many minutes without keyboard or mouse use anywhere on the computer. 0 = off. */
  idleMinutes: number
  /** Also lock when Windows itself is locked or goes to sleep. */
  onSystemLock: boolean
}

export const defaultLock = (): LockSettings => ({ enabled: false, idleMinutes: 5, onSystemLock: true })

export function sanitizeLock(raw: unknown): LockSettings {
  const d = defaultLock()
  if (typeof raw !== 'object' || raw === null) return d
  const r = raw as Record<string, unknown>
  const idle = typeof r.idleMinutes === 'number' && (LOCK_IDLE_CHOICES as readonly number[]).includes(r.idleMinutes) ? r.idleMinutes : d.idleMinutes
  return { enabled: r.enabled === true, idleMinutes: idle, onSystemLock: r.onSystemLock !== false }
}

export interface LockState {
  enabled: boolean
  locked: boolean
  /** Whether Windows Hello can be used on this computer. null = not checked yet. */
  available: boolean | null
}

/** What the Windows check printed. The words are Windows' own enum names. */
export function parseAvailability(output: string): boolean {
  return output.trim().split(/\r?\n/).pop()?.trim() === 'Available'
}

export type Verification = 'verified' | 'cancelled' | 'unavailable' | 'failed'

export function parseVerification(output: string): Verification {
  const word = output.trim().split(/\r?\n/).pop()?.trim() ?? ''
  if (word === 'Verified') return 'verified'
  if (word === 'Canceled') return 'cancelled'
  if (word === 'DeviceNotPresent' || word === 'NotConfiguredForUser' || word === 'DisabledByPolicy') return 'unavailable'
  return 'failed' // RetriesExhausted, DeviceBusy, anything unexpected: never treated as success
}
