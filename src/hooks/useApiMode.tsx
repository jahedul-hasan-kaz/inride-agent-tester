import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

// The API key lives in memory + sessionStorage only (cleared when the tab closes).
const KEY = 'inride-tester:apiKey'

function readKey(): string {
  try {
    return window.sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
function writeKey(v: string) {
  try {
    if (v) window.sessionStorage.setItem(KEY, v)
    else window.sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

interface ApiModeValue {
  apiMode: boolean
  apiKey: string
  setApiMode: (v: boolean) => void
  setApiKey: (v: string) => void
  /** '/v1' in API mode, '/v1/playground' otherwise. */
  prefix: string
}

const Ctx = createContext<ApiModeValue | null>(null)

export function ApiModeProvider({ children }: { children: ReactNode }) {
  const [apiMode, setApiMode] = useState(false)
  const [apiKey, setKey] = useState(readKey)
  const value = useMemo(
    () => ({
      apiMode,
      apiKey,
      setApiMode,
      setApiKey: (v: string) => {
        setKey(v)
        writeKey(v)
      },
      prefix: apiMode ? '/v1' : '/v1/playground',
    }),
    [apiMode, apiKey],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApiMode() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApiMode outside ApiModeProvider')
  return c
}
