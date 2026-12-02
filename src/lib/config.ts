import { loadJSON, saveJSON } from './storage'

export const DEFAULT_BASE_URL = (
  import.meta.env.VITE_AI_AGENT_URL || 'https://ai-agent-e67omzgiyq-ue.a.run.app'
).replace(/\/+$/, '')

export interface Environment {
  id: string
  name: string
  url: string
  /** Marked by the user. Production is also inferred from /health `env`. */
  production: boolean
}

export const DEFAULT_ENV: Environment = {
  id: 'default',
  name: 'Default',
  url: DEFAULT_BASE_URL,
  production: true,
}

export function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

export function loadEnvironments(): Environment[] {
  const saved = loadJSON<Environment[]>('environments', [])
  const valid = Array.isArray(saved)
    ? saved.filter((e) => e && typeof e.url === 'string' && typeof e.id === 'string')
    : []
  // The env-var URL is always available and always first.
  return [DEFAULT_ENV, ...valid.filter((e) => e.id !== DEFAULT_ENV.id)]
}

export function saveEnvironments(envs: Environment[]): void {
  saveJSON(
    'environments',
    envs.filter((e) => e.id !== DEFAULT_ENV.id),
  )
}

export function isProductionEnvName(env: string | undefined): boolean {
  return !!env && /^(prod|production)$/i.test(env)
}
