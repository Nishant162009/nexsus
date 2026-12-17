import { execFile } from 'node:child_process'
import { powerMonitor, type BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc'
import { parseAvailability, parseVerification, type LockSettings, type LockState, type Verification } from '../../shared/lock'

/**
 * PowerShell 5 (built into Windows) can ask Windows Hello to verify the person: fingerprint, face or PIN.
 * The script is fixed text, never built from any input, and passed encoded so quoting cannot matter.
 */
function script(body: string): string {
  const full = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
[void][Windows.Security.Credentials.UI.UserConsentVerifier, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]
${body}
`
  return Buffer.from(full, 'utf16le').toString('base64')
}

const CHECK = script(`Write-Output (Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()) ([Windows.Security.Credentials.UI.UserConsentVerifierAvailability]))`)
const ASK = script(`Write-Output (Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync('Unlock NEXUS')) ([Windows.Security.Credentials.UI.UserConsentVerificationResult]))`)

function powershell(encoded: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve('')
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: timeoutMs },
      (error, stdout) => resolve(error ? '' : String(stdout))
    )
  })
}

export class AppLock {
  private locked = false
  private available: boolean | null = null
  private asking = false
  private wasEnabled = false
  private timer: NodeJS.Timeout | null = null

  constructor(
    private readonly win: BrowserWindow,
    private readonly getSettings: () => LockSettings,
    private readonly onLockedChanged: (locked: boolean) => void
  ) {}

  /** Call once at startup. Locks straight away when the lock is on, so the window never opens unlocked. */
  start(): void {
    this.wasEnabled = this.getSettings().enabled
    if (this.wasEnabled) this.setLocked(true)
    this.timer = setInterval(() => this.checkIdle(), 15_000)
    this.timer.unref()
    const onSystem = (): void => {
      const s = this.getSettings()
      if (s.enabled && s.onSystemLock) this.setLocked(true)
    }
    powerMonitor.on('lock-screen', onSystem)
    powerMonitor.on('suspend', onSystem)
    void this.refreshAvailability()
  }

  state(): LockState {
    return { enabled: this.getSettings().enabled, locked: this.locked, available: this.available }
  }

  /** The settings changed: turning the lock on needs Windows Hello to work, otherwise a person could lock themselves out. */
  async settingsChanged(): Promise<void> {
    const enabled = this.getSettings().enabled
    if (enabled === this.wasEnabled) return // settings save on every slider move; only the lock switch matters here
    this.wasEnabled = enabled
    if (enabled) {
      await this.refreshAvailability()
    } else if (this.locked) {
      this.setLocked(false)
    } else this.publish()
  }

  lockNow(): void {
    if (this.getSettings().enabled && this.available !== false) this.setLocked(true)
  }

  /** Shows the Windows Hello prompt. Only a result of exactly "Verified" unlocks. */
  async unlock(): Promise<LockState> {
    if (!this.locked || this.asking) return this.state()
    this.asking = true
    try {
      const result: Verification = parseVerification(await powershell(ASK, 120_000))
      if (result === 'verified') this.setLocked(false)
      else if (result === 'unavailable') {
        this.available = false
        this.publish()
      }
    } finally {
      this.asking = false
    }
    return this.state()
  }

  async refreshAvailability(): Promise<void> {
    this.available = process.platform === 'win32' ? parseAvailability(await powershell(CHECK, 20_000)) : false
    // Never stay locked behind a lock that cannot be opened.
    if (!this.available && this.locked) this.setLocked(false)
    else this.publish()
  }

  private checkIdle(): void {
    const s = this.getSettings()
    if (!s.enabled || s.idleMinutes === 0 || this.locked || this.available === false) return
    if (powerMonitor.getSystemIdleTime() >= s.idleMinutes * 60) this.setLocked(true)
  }

  private setLocked(value: boolean): void {
    if (this.locked === value) return
    this.locked = value
    this.onLockedChanged(value)
    this.publish()
  }

  private publish(): void {
    if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) this.win.webContents.send(IPC.lock.changed, this.state())
  }
}
