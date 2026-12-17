import { useEffect, useState } from 'react'

export function useOnline(): boolean {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    let alive = true
    void window.nexus.network.isOnline().then((v) => alive && setOnline(v !== false))
    const off = window.nexus.network.onChanged(setOnline)
    return () => {
      alive = false
      off()
    }
  }, [])
  return online
}
