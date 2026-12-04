import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  DEFAULT_ENV,
  isProductionEnvName,
  loadEnvironments,
  normalizeUrl,
  saveEnvironments,
  type Environment,
} from '@/lib/config'
import { loadJSON, saveJSON } from '@/lib/storage'
import { useHealth } from './queries'

interface EnvironmentContextValue {
  environments: Environment[]
  active: Environment
  baseUrl: string
  /** True when the user marked it production or /health reports a prod env. */
  isProduction: boolean
  /** The server's general.is_write, from /health `tools`: true = live, false = dry_run, null = unknown / no database. */
  serverWrites: boolean | null
  setActive: (id: string) => void
  addEnvironment: (env: Omit<Environment, 'id'>) => void
  updateEnvironment: (id: string, patch: Partial<Omit<Environment, 'id'>>) => void
  removeEnvironment: (id: string) => void
}

const EnvironmentContext = createContext<EnvironmentContextValue | null>(null)

export function EnvironmentProvider({ children }: { children: ReactNode }) {
  const [environments, setEnvironments] = useState<Environment[]>(loadEnvironments)
  const [activeId, setActiveId] = useState<string>(() => loadJSON('activeEnv', DEFAULT_ENV.id))

  const active = environments.find((e) => e.id === activeId) ?? environments[0]
  const health = useHealth(active.url)
  const isProduction = active.production || isProductionEnvName(health.data?.env)
  const tools = health.data?.tools
  const serverWrites = tools === 'live' ? true : tools === 'dry_run' ? false : null

  const persist = useCallback((next: Environment[]) => {
    setEnvironments(next)
    saveEnvironments(next)
  }, [])

  const setActive = useCallback((id: string) => {
    setActiveId(id)
    saveJSON('activeEnv', id)
  }, [])

  const addEnvironment = useCallback(
    (env: Omit<Environment, 'id'>) => {
      const id = `env-${Date.now().toString(36)}`
      persist([...environments, { ...env, url: normalizeUrl(env.url), id }])
      setActive(id)
    },
    [environments, persist, setActive],
  )

  const updateEnvironment = useCallback(
    (id: string, patch: Partial<Omit<Environment, 'id'>>) => {
      if (id === DEFAULT_ENV.id) return
      persist(
        environments.map((e) =>
          e.id === id ? { ...e, ...patch, url: normalizeUrl(patch.url ?? e.url) } : e,
        ),
      )
    },
    [environments, persist],
  )

  const removeEnvironment = useCallback(
    (id: string) => {
      if (id === DEFAULT_ENV.id) return
      persist(environments.filter((e) => e.id !== id))
      if (activeId === id) setActive(DEFAULT_ENV.id)
    },
    [environments, persist, activeId, setActive],
  )

  const value = useMemo(
    () => ({
      environments,
      active,
      baseUrl: active.url,
      isProduction,
      serverWrites,
      setActive,
      addEnvironment,
      updateEnvironment,
      removeEnvironment,
    }),
    [environments, active, isProduction, serverWrites, setActive, addEnvironment, updateEnvironment, removeEnvironment],
  )

  return <EnvironmentContext.Provider value={value}>{children}</EnvironmentContext.Provider>
}

export function useEnvironment() {
  const ctx = useContext(EnvironmentContext)
  if (!ctx) throw new Error('useEnvironment must be used inside EnvironmentProvider')
  return ctx
}
