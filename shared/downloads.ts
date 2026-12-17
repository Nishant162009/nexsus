/** Download filename safety (pure functions, unit tested). */

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

/** File types that can run code when opened. Opening these always needs explicit confirmation. */
const RISKY_EXTENSIONS = new Set([
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'ps1', 'psm1', 'vbs', 'vbe', 'js', 'jse',
  'wsf', 'wsh', 'hta', 'jar', 'lnk', 'reg', 'dll', 'cpl', 'msc', 'msp', 'appx', 'msix', 'appxbundle', 'gadget', 'chm',
  'url', 'scf', 'inf', 'sct', 'ws', 'jnlp', 'application', 'appinstaller', 'iso', 'img', 'vhd', 'vhdx',
  'docm', 'xlsm', 'pptm', 'xll', 'diagcab', 'library-ms', 'py', 'pyw'
])

/** Make a server-supplied filename safe to use as a Windows file name. */
export function sanitizeFilename(raw: string): string {
  let name = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
  name = name.replace(/^\.+/, '').replace(/[. ]+$/, '')
  if (!name) return 'download'

  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot, dot + 21) : ''

  let safeBase = RESERVED.test(base.split('.')[0] ?? '') ? `_${base}` : base
  safeBase = safeBase.slice(0, Math.max(1, 150 - ext.length)).replace(/[. ]+$/, '')
  return (safeBase || 'download') + ext
}

export function isRiskyFilename(filename: string): boolean {
  const dot = filename.lastIndexOf('.')
  if (dot < 0) return false
  return RISKY_EXTENSIONS.has(filename.slice(dot + 1).trim().toLowerCase())
}
