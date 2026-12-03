import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api'
import { sendChat, type ChatMessage, type ChatRequest, type ReplyMeta } from '@/lib/chat'
import type { ChatSettings } from '@/lib/settings'
import type { SelectedThread } from '@/lib/types'
import { isNoop } from '@/components/conversation/MessageBubble'

export type TurnStatus = 'waiting' | 'streaming' | 'done' | 'error' | 'stopped'

export interface Turn {
  id: string
  userText: string
  status: TurnStatus
  content: string
  meta: ReplyMeta | null
  error: (ApiError & { midStream?: boolean }) | null
  startedAt: number
  endedAt: number | null
  agent: string
  model: string
  stored: boolean // store was on for this turn
  /** Kept for the Part 3 inspector. */
  request: ChatRequest
  rawEvents: string[]
  response: unknown
}

export interface SendContext {
  baseUrl: string
  apiMode: boolean
  apiKey: string
  thread: SelectedThread | null
  settings: ChatSettings
  nodeData: Record<string, unknown> | null
}

export function buildRequest(ctx: SendContext, messages: ChatMessage[]): ChatRequest {
  const s = ctx.settings
  const body: ChatRequest = { model: s.model ?? '', messages, stream: s.stream }
  if (s.agent) body.agent = s.agent
  const t = ctx.thread
  if (t) {
    body.tenant_id = t.tenantId
    if (t.channel === 'sms') body.sms_thread_key = t.key
    else body.email_thread_key = t.key
    body.channel = t.channel
  }
  if (t && s.store) {
    body.store = true
    body.sent_by = 'chat-tester'
  }
  body.use_tools = s.useTools
  if (ctx.nodeData) body.node_data = ctx.nodeData
  if (s.guardModel) {
    body.is_guard_apply = true
    body.guard_model = s.guardModel
    body.guard_reasoning_effort = s.guardReasoningEffort
  }
  body.record_opt_out = s.recordOptOut
  body.opt_out_gate = s.optOutGate
  body.reroute_noop = s.rerouteNoop
  body.empty_retries = s.emptyRetries
  if (s.temperature != null) body.temperature = s.temperature
  if (s.topP != null) body.top_p = s.topP
  if (s.topK != null) body.top_k = s.topK
  body.reasoning_effort = s.reasoningEffort
  if (s.maxTokens != null) body.max_tokens = s.maxTokens
  const stop = s.stop.map((x) => x).filter((x) => x.length > 0).slice(0, 4)
  if (stop.length) body.stop = stop
  if (s.responseFormat === 'json_object') body.response_format = { type: 'json_object' }
  if (s.responseFormat === 'json_schema') {
    let schema: unknown = {}
    try {
      schema = JSON.parse(s.jsonSchema)
    } catch {
      /* validated in UI */
    }
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: s.jsonSchemaName || 'reply', schema, strict: s.jsonSchemaStrict },
    }
  }
  return body
}

/** Only this session's turns: customer text, plus replies that were actually "sent". */
function historyFor(turns: Turn[]): ChatMessage[] {
  const msgs: ChatMessage[] = []
  for (const t of turns) {
    msgs.push({ role: 'user', content: t.userText })
    if (t.status === 'done' && t.content.trim() && !isNoop(t.content))
      msgs.push({ role: 'assistant', content: t.content })
  }
  return msgs
}

const newId = () => Math.random().toString(36).slice(2, 10)

export function useChatSession(resetKey: string) {
  const [turns, setTurns] = useState<Turn[]>([])
  const abortRef = useRef<AbortController | null>(null)

  const patch = useCallback((id: string, p: Partial<Turn> | ((t: Turn) => Partial<Turn>)) => {
    setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...(typeof p === 'function' ? p(t) : p) } : t)))
  }, [])

  const busy = turns.some((t) => t.status === 'waiting' || t.status === 'streaming')

  const run = useCallback(
    async (ctx: SendContext, userText: string, prior: Turn[]) => {
      const messages = [...historyFor(prior), { role: 'user' as const, content: userText }]
      const request = buildRequest(ctx, messages)
      const id = newId()
      const turn: Turn = {
        id,
        userText,
        status: 'waiting',
        content: '',
        meta: null,
        error: null,
        startedAt: Date.now(),
        endedAt: null,
        agent: ctx.settings.agent ?? 'general',
        model: ctx.settings.model ?? '',
        stored: !!request.store,
        request,
        rawEvents: [],
        response: null,
      }
      setTurns([...prior, turn])
      const ac = new AbortController()
      abortRef.current = ac
      try {
        const result = await sendChat(ctx.baseUrl, request, {
          apiMode: ctx.apiMode,
          apiKey: ctx.apiKey,
          signal: ac.signal,
          onFirstChunk: () => patch(id, { status: 'streaming' }),
          onContent: (d) => patch(id, (t) => ({ content: t.content + d })),
          onRawEvent: (raw) => patch(id, (t) => ({ rawEvents: [...t.rawEvents, raw] })),
        })
        patch(id, { status: 'done', meta: result.meta, response: result.response ?? null, endedAt: Date.now() })
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          patch(id, { status: 'stopped', endedAt: Date.now() })
        } else {
          const e =
            err instanceof ApiError ? err : new ApiError((err as Error)?.message ?? String(err), 0, 'client_error')
          patch(id, { status: 'error', error: e, endedAt: Date.now() })
        }
      } finally {
        if (abortRef.current === ac) abortRef.current = null
      }
    },
    [patch],
  )

  const send = useCallback(
    (ctx: SendContext, text: string) => {
      if (busy) return
      void run(ctx, text, turns)
    },
    [busy, run, turns],
  )

  /** Resend the last customer message after a failure (or stop). */
  const retry = useCallback(
    (ctx: SendContext) => {
      if (busy || turns.length === 0) return
      const last = turns[turns.length - 1]
      void run(ctx, last.userText, turns.slice(0, -1))
    },
    [busy, run, turns],
  )

  const stop = useCallback(() => abortRef.current?.abort(), [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setTurns([])
  }, [])

  // New thread / environment: start a fresh session.
  useEffect(() => {
    reset()
  }, [resetKey, reset])

  return { turns, busy, send, retry, stop, reset }
}
