import { ApiError, parseErrorBody, rawRequest } from './api'
import type { Channel } from './types'

// ---------- Response shapes ----------
export interface ToolCall {
  id: string
  name: string
  kind: 'db' | 'code' | 'http' | string
  arguments: unknown
  ok: boolean
  latency_ms: number
  error: string | null
  dry_run: boolean
  from_text: boolean
}
export interface GuardResult {
  status: 'safe' | 'unsafe' | 'error'
  model: string
  action: 'allow' | 'noop' | 'block'
  severity: string | null
  categories: { category: string; severity: string; label: string; source: string }[]
  latency_ms: number
  error: string | null
  blocked: boolean
  leads_guard_id: string | null
}
export interface Routing {
  outcome: string
  from_agent: string
  to_agent: string | null
}
export interface Stored {
  channel: Channel
  inbound_id: string
  outbound_id: string
  error: string | null
}
export interface Usage {
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
}

/** Everything the metadata line needs; filled from the non-stream body or the final SSE chunk. */
export interface ReplyMeta {
  model?: string
  model_type?: string
  finish_reason?: string | null
  usage?: Usage
  latency_ms?: number
  fallback_used?: boolean
  tools_used?: string[]
  tool_calls?: ToolCall[]
  stored?: Stored | null
  guard?: GuardResult | null
  routing?: Routing | null
  channel?: Channel
}

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export type ChatRequest = Record<string, unknown> & {
  model: string
  messages: ChatMessage[]
  stream?: boolean
}

export interface ChatCallbacks {
  onContent: (delta: string) => void
  onFirstChunk?: () => void
  onRawEvent?: (raw: string) => void
}

export interface ChatResult {
  meta: ReplyMeta
  content: string
  /** Full JSON body (non-stream) — streams record raw events via onRawEvent. */
  response?: unknown
}

function pickMeta(o: Record<string, unknown>): ReplyMeta {
  const keys = [
    'model', 'model_type', 'usage', 'latency_ms', 'fallback_used', 'tools_used',
    'tool_calls', 'stored', 'guard', 'routing', 'channel',
  ] as const
  const m: Record<string, unknown> = {}
  for (const k of keys) if (k in o) m[k] = o[k]
  return m as ReplyMeta
}

export function chatPath(apiMode: boolean) {
  return apiMode ? '/v1/chat/completions' : '/v1/playground/chat/completions'
}

/**
 * POST a chat request. Streams with fetch + ReadableStream when body.stream is true.
 * Throws ApiError for HTTP errors (before streaming) and for `data: {"error":…}` events
 * (status 200, `midStream` flag set on the error).
 */
export async function sendChat(
  base: string,
  body: ChatRequest,
  opts: { apiMode: boolean; apiKey: string | null; signal: AbortSignal } & ChatCallbacks,
): Promise<ChatResult> {
  const res = await rawRequest(base, chatPath(opts.apiMode), {
    method: 'POST',
    body,
    apiKey: opts.apiMode ? opts.apiKey : null,
    signal: opts.signal,
  })

  if (!body.stream) {
    const json = (await res.json()) as Record<string, unknown>
    const choice = (json.choices as { message?: { content?: string }; finish_reason?: string }[] | undefined)?.[0]
    const content = choice?.message?.content ?? ''
    opts.onFirstChunk?.()
    opts.onContent(content)
    return { content, response: json, meta: { ...pickMeta(json), finish_reason: choice?.finish_reason ?? null } }
  }

  if (!res.body) throw new ApiError('Streaming not supported by this browser.', 0, 'client_error')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let meta: ReplyMeta = {}
  let first = true

  const handleEvent = (raw: string) => {
    const data = raw
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).replace(/^ /, ''))
      .join('\n')
    if (!data) return false
    opts.onRawEvent?.(data)
    if (data.trim() === '[DONE]') return true
    let obj: Record<string, unknown>
    try {
      obj = JSON.parse(data)
    } catch {
      return false
    }
    if (obj.error) {
      const err = parseErrorBody(200, obj)
      ;(err as ApiError & { midStream?: boolean }).midStream = true
      throw err
    }
    if (first) {
      first = false
      opts.onFirstChunk?.()
      meta = { ...meta, model: obj.model as string, model_type: obj.model_type as string }
    }
    const choice = (obj.choices as { delta?: { content?: string }; finish_reason?: string | null }[] | undefined)?.[0]
    const delta = choice?.delta?.content
    if (delta) {
      content += delta
      opts.onContent(delta)
    }
    if (choice?.finish_reason) {
      meta = { ...meta, ...pickMeta(obj), finish_reason: choice.finish_reason }
    }
    return false
  }

  for (;;) {
    const { done, value } = await reader.read()
    if (value) buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split(/\r?\n\r?\n/)
    buffer = parts.pop() ?? ''
    for (const p of parts) {
      if (handleEvent(p)) {
        reader.cancel().catch(() => {})
        return { content, meta }
      }
    }
    if (done) {
      if (buffer.trim()) handleEvent(buffer)
      return { content, meta }
    }
  }
}

// ---------- SMS segments ----------
const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
const GSM_EXT = '^{}\\[~]|€'

/** 160/153 for GSM-7 text; 70/67 when it has emoji or characters outside GSM-7 (most accents). */
export function smsSegments(text: string) {
  let gsm = true
  let units = 0
  for (const ch of text) {
    if (GSM_BASIC.includes(ch)) units += 1
    else if (GSM_EXT.includes(ch)) units += 2
    else {
      gsm = false
      break
    }
  }
  if (!gsm) units = text.length // UTF-16 code units: emoji count as 2
  const single = gsm ? 160 : 70
  const multi = gsm ? 153 : 67
  const segments = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / multi)
  const limit = segments <= 1 ? single : segments * multi
  return { encoding: gsm ? 'GSM-7' : 'Unicode', chars: units, segments, remaining: limit - units }
}
