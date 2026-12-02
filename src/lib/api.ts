import type { Channel, Health, HistoryPage, Tenant, ThreadSummary } from './types'

/** Normalised error for every gateway failure, including network/CORS errors. */
export class ApiError extends Error {
  status: number // 0 = network / CORS
  type: string
  code: string | null
  constructor(message: string, status: number, type: string, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.type = type
    this.code = code
  }
  get isNetwork() {
    return this.status === 0
  }
}

/** Parse `{ error: { message, type, code } }` or `{ detail }` bodies. */
export function parseErrorBody(status: number, body: unknown, fallbackText = ''): ApiError {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    if (b.error && typeof b.error === 'object') {
      const e = b.error as Record<string, unknown>
      return new ApiError(
        String(e.message ?? `HTTP ${status}`),
        status,
        String(e.type ?? 'api_error'),
        e.code == null ? null : String(e.code),
      )
    }
    if (b.detail !== undefined) {
      const detail = typeof b.detail === 'string' ? b.detail : JSON.stringify(b.detail)
      return new ApiError(detail, status, 'api_error')
    }
  }
  return new ApiError(fallbackText || `HTTP ${status}`, status, 'api_error')
}

export interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  apiKey?: string | null
  signal?: AbortSignal
}

/** fetch wrapper: throws ApiError for HTTP and network failures (AbortError passes through). */
export async function rawRequest(base: string, path: string, opts: RequestOptions = {}): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.apiKey) headers['Authorization'] = `Bearer ${opts.apiKey}`
  let res: Response
  try {
    res = await fetch(base + path, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    })
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    throw new ApiError(
      'Network error: the request was blocked or the service is unreachable.',
      0,
      'network_error',
    )
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let body: unknown = null
    try {
      body = JSON.parse(text)
    } catch {
      /* not JSON */
    }
    throw parseErrorBody(res.status, body, text.slice(0, 300))
  }
  return res
}

export async function requestJSON<T>(base: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await rawRequest(base, path, opts)
  return (await res.json()) as T
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export const PLAYGROUND = '/v1/playground'

export interface ModelInfo {
  id: string
  type: 'frontier' | 'opensource'
  provider: string
  model: string
}
export interface NodeInput {
  node: string
  fields: string[]
  list_of_rows: boolean
  used_by: string[]
}
export interface AgentInfo {
  id: string
  label: string
  default: boolean
  prompt_tokens: number
  tools: string[]
  inputs: NodeInput[]
}
export interface GuardModelInfo {
  id: string
  provider: string
  model: string
  kind: 'llama_guard' | 'granite_guardian' | null
  supported: boolean
}

/** Model / agent / guard lists, from the playground surface or (API mode) /v1 with a key. */
export async function listFrom<T>(
  base: string,
  prefix: string,
  name: 'models' | 'agents' | 'guard-models',
  apiKey: string | null,
  signal?: AbortSignal,
) {
  return (await requestJSON<{ data: T[] }>(base, `${prefix}/${name}`, { apiKey, signal })).data
}

export const api = {
  health: (base: string, signal?: AbortSignal) => requestJSON<Health>(base, '/health', { signal }),

  tenants: async (base: string, signal?: AbortSignal) =>
    (await requestJSON<{ data: Tenant[] }>(base, `${PLAYGROUND}/tenants`, { signal })).data,

  threads: async (
    base: string,
    p: { channel: Channel; tenantId?: string | null; customer?: string; text?: string; limit?: number },
    signal?: AbortSignal,
  ) =>
    (
      await requestJSON<{ data: ThreadSummary[] }>(
        base,
        `${PLAYGROUND}/threads${qs({
          channel: p.channel,
          tenant_id: p.tenantId,
          customer: p.customer,
          text: p.text,
          limit: p.limit ?? 100,
        })}`,
        { signal },
      )
    ).data,

  history: (
    base: string,
    p: { tenantId: string; key: string; channel: Channel; limit?: number; before?: string | null },
    signal?: AbortSignal,
  ) =>
    requestJSON<HistoryPage>(
      base,
      `${PLAYGROUND}/history${qs({
        tenant_id: p.tenantId,
        key: p.key,
        channel: p.channel,
        limit: p.limit ?? 50,
        before: p.before,
      })}`,
      { signal },
    ),
}
