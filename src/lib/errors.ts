export interface ErrorCopy {
  title: string
  hint: string
}

/** Plain-language copy for Chromium network error names. */
export function describeLoadError(description: string): ErrorCopy {
  const d = description.toUpperCase()
  if (d.includes('NAME_NOT_RESOLVED'))
    return { title: "We can't find that site", hint: 'Check the address for typos, then check your internet connection.' }
  if (d.includes('INTERNET_DISCONNECTED') || d.includes('NETWORK_CHANGED') || d.includes('ADDRESS_UNREACHABLE') || d.includes('NETWORK_ACCESS_DENIED'))
    return { title: "You're offline", hint: 'Reconnect to the internet and try again.' }
  if (d.includes('CONNECTION_REFUSED'))
    return { title: 'The site refused the connection', hint: 'The server may be down or not accepting connections right now.' }
  if (d.includes('TIMED_OUT'))
    return { title: 'The site took too long to respond', hint: 'The server may be busy. Try again in a moment.' }
  if (d.includes('CONNECTION_RESET') || d.includes('CONNECTION_CLOSED') || d.includes('EMPTY_RESPONSE'))
    return { title: 'The connection was interrupted', hint: 'Try loading the page again.' }
  if (d.includes('CERT') || d.includes('SSL') || d.includes('BAD_SSL'))
    return {
      title: "This connection isn't secure",
      hint: "NEXUS blocked this page because its security certificate isn't valid. Don't enter personal information on this site."
    }
  if (d.includes('RENDER_PROCESS_GONE'))
    return { title: 'This page crashed', hint: 'Reload the page to try again.' }
  return { title: "This page didn't load", hint: 'Try again. If it keeps failing, the site may be unavailable.' }
}
