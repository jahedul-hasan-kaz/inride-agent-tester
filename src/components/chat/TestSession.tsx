import { useEffect, useState } from 'react'
import { AlertCircle, RotateCcw } from 'lucide-react'
import type { Turn } from '@/hooks/useChatSession'
import { cn } from '@/lib/utils'
import { MessageBubble, NoopChip, isNoop } from '../conversation/MessageBubble'
import { Button, Spinner } from '../ui/primitives'

interface Props {
  turns: Turn[]
  writesOn: boolean
  busy: boolean
  onRetry: () => void
}

export function TestSession({ turns, writesOn, busy, onRetry }: Props) {
  if (turns.length === 0) return null
  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center gap-2 py-2 text-[11px] font-semibold uppercase tracking-wider text-brand-text">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-brand-line" />
        Test session
        {writesOn && <span className="rounded-full border border-warn-line bg-warn-soft px-2 py-0.5 text-warn">server writes on</span>}
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-brand-line" />
      </div>
      {turns.map((t, i) => (
        <div key={t.id} className="space-y-2">
          <MessageBubble side="left" tone="test" body={t.userText} footer="You, as the customer" />
          <ReplyBubble turn={t} canRetry={!busy && i === turns.length - 1} onRetry={onRetry} />
        </div>
      ))}
    </div>
  )
}

function Elapsed({ from }: { from: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [])
  return <>{((now - from) / 1000).toFixed(1)}s</>
}

function ReplyBubble({ turn: t, canRetry, onRetry }: { turn: Turn; canRetry: boolean; onRetry: () => void }) {
  const waiting = t.status === 'waiting'
  const streaming = t.status === 'streaming'
  const failed = t.status === 'error' || t.status === 'stopped'

  let body: React.ReactNode
  if (waiting) {
    body = (
      <span className="inline-flex items-center gap-2 text-muted">
        <Spinner className="h-3.5 w-3.5" /> Agent is working… <Elapsed from={t.startedAt} />
      </span>
    )
  } else if (t.status === 'done' && isNoop(t.content)) {
    body = <NoopChip />
  } else if (t.status === 'done' && !t.content.trim()) {
    body = <span className="italic text-faint">(empty reply)</span>
  } else {
    body = (
      <>
        {t.content}
        {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-fg-soft" />}
      </>
    )
  }

  const errorBox = failed ? (
    <div className="mt-2 rounded-md border border-danger-line bg-danger-soft p-2 text-xs text-danger">
      {t.status === 'stopped' ? (
        <p className="font-medium">Stopped.</p>
      ) : (
        <>
          <p className="flex items-start gap-1 font-medium">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-words">{t.error?.message}</span>
          </p>
          <p className="mt-0.5 text-danger">
            {t.error?.midStream ? 'Failed mid-stream' : t.error?.status ? `HTTP ${t.error.status}` : 'Network error'}
            {t.error?.type ? ` · ${t.error.type}` : ''}
            {t.error?.code ? ` · ${t.error.code}` : ''}
          </p>
        </>
      )}
      {canRetry && (
        <Button size="sm" variant="outline" className="mt-1.5 h-7" onClick={onRetry}>
          <RotateCcw className="h-3 w-3" /> Retry
        </Button>
      )}
    </div>
  ) : null

  return (
    <MessageBubble
      side="right"
      tone="test"
      collapsible={t.status === 'done'}
      body={
        <>
          {(t.content || !failed) && <span className={cn(failed && 'opacity-70')}>{body}</span>}
          {errorBox}
        </>
      }
      footer={<MetaLine turn={t} />}
    />
  )
}

/** One metadata line under the reply bubble. */
export function MetaLine({ turn: t }: { turn: Turn }) {
  const m = t.meta
  const items: { text: string; tone?: 'warn' | 'bad' | 'good' }[] = []
  items.push({ text: t.agent })
  items.push({ text: m?.model || t.model })
  const ms = m?.latency_ms ?? (t.endedAt ? t.endedAt - t.startedAt : null)
  if (ms != null) items.push({ text: `${(ms / 1000).toFixed(1)}s` })
  if (m?.usage) items.push({ text: `${m.usage.completion_tokens} tokens` })
  if (m?.finish_reason === 'length') items.push({ text: 'cut off at max tokens', tone: 'warn' })
  if (m?.fallback_used) items.push({ text: 'fallback model', tone: 'warn' })
  if (m?.stored) {
    if (m.stored.error) items.push({ text: `not saved: ${m.stored.error}`, tone: 'bad' })
    else items.push({ text: 'saved to log', tone: 'warn' })
  } else if (t.stored && t.status === 'done') {
    items.push({ text: 'not saved', tone: 'bad' })
  }
  if (m?.tools_used?.length) items.push({ text: `tools: ${m.tools_used.join(', ')}` })
  const failedTools = m?.tool_calls?.filter((c) => !c.ok).map((c) => c.name) ?? []
  if (failedTools.length) items.push({ text: `failed: ${failedTools.join(', ')}`, tone: 'bad' })
  const textTools = m?.tool_calls?.filter((c) => c.from_text).map((c) => c.name) ?? []
  if (textTools.length) items.push({ text: `written as text: ${textTools.join(', ')}`, tone: 'warn' })
  const dry = m?.tool_calls?.filter((c) => c.dry_run).length ?? 0
  if (dry) items.push({ text: `${dry} dry run` })
  if (m?.routing) {
    const r = m.routing
    items.push({ text: `${r.outcome}${r.to_agent ? ` ${r.from_agent} → ${r.to_agent}` : ''}`, tone: 'warn' })
  }
  if (m?.guard) {
    const g = m.guard
    const cats = g.categories?.map((c) => c.label || c.category).join(', ')
    items.push({
      text: `guard ${g.status} · ${g.action}${cats ? ` (${cats})` : ''}${g.error ? ` · ${g.error}` : ''}`,
      tone: g.status === 'safe' ? 'good' : 'bad',
    })
  }
  return (
    <span className="flex flex-wrap justify-end gap-x-1.5 gap-y-0.5">
      {items.map((it, i) => (
        <span
          key={i}
          className={cn(
            it.tone === 'warn' && 'text-warn',
            it.tone === 'bad' && 'font-medium text-danger',
            it.tone === 'good' && 'text-good',
          )}
        >
          {i > 0 && <span className="mr-1.5 text-faint">·</span>}
          {it.text}
        </span>
      ))}
    </span>
  )
}
