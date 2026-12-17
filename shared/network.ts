/** Chromium net error codes that mean "the network was the problem", so retrying later can help. */
const NETWORK_CODES = new Set([
  -21, // NETWORK_CHANGED
  -100, // CONNECTION_CLOSED
  -101, // CONNECTION_RESET
  -102, // CONNECTION_REFUSED
  -104, // CONNECTION_FAILED
  -105, // NAME_NOT_RESOLVED
  -106, // INTERNET_DISCONNECTED
  -109, // ADDRESS_UNREACHABLE
  -118, // CONNECTION_TIMED_OUT
  -137 // NAME_RESOLUTION_FAILED
])

export function isNetworkErrorCode(code: number): boolean {
  return NETWORK_CODES.has(code)
}

/** Names that only a fixed secure-DNS provider that is blocked or down would explain. */
export function isDnsFailureCode(code: number): boolean {
  return code === -105 || code === -137
}
