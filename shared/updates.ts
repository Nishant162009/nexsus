/** What the updater is doing. Main process owns this; the interface only shows it. */
export type UpdateStatus =
  | 'unsupported' // running from source (npm run dev) - there is nothing to update
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error'

export interface UpdateState {
  status: UpdateStatus
  /** Version on offer (available / downloading / ready). */
  version: string | null
  /** 0-100 while downloading. */
  percent: number
  /** Short, human-readable reason when status is 'error'. */
  error: string | null
  /** Epoch ms of the last finished check, or null. */
  checkedAt: number | null
}

export const initialUpdateState = (supported: boolean): UpdateState => ({
  status: supported ? 'idle' : 'unsupported',
  version: null,
  percent: 0,
  error: null,
  checkedAt: null
})

/** Shown when electron-updater is switched off in this build, so it never even tries. */
export const NO_UPDATE_CONFIG_MESSAGE = 'This build has no update source configured. Install NEXUS from a GitHub release to get updates.'

/** Turns a raw updater error into one short sentence without paths or stack traces. */
export function friendlyUpdateError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('404') || m.includes('latest.yml') || m.includes('not found')) return 'No published release was found yet.'
  if (m.includes('enotfound') || m.includes('econnrefused') || m.includes('etimedout') || m.includes('timeout') || m.includes('timed out') || m.includes('enetunreach') || m.includes('econnreset') || m.includes('network') || m.includes('err_internet'))
    return 'Could not reach the update server. Check your internet connection.'
  if (m.includes('sha512') || m.includes('checksum')) return 'The downloaded update failed its integrity check and was discarded.'
  if (m.includes('rate limit') || m.includes('403')) return 'GitHub is limiting requests right now. Try again later.'
  // Unknown failure: keep it short and path-free, but say what it was so it can be fixed instead of guessed at.
  const detail = message.split('\n')[0].replace(/[A-Za-z]:\\\S*/g, '').replace(/\s+/g, ' ').trim().slice(0, 110)
  return detail ? `The update check failed: ${detail}` : 'The update check failed. Try again later.'
}
