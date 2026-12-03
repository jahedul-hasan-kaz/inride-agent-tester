import { useRef, useState } from 'react'
import { Eraser, Send, Settings, Square } from 'lucide-react'
import type { AgentInfo, GuardModelInfo, ModelInfo } from '@/lib/api'
import { smsSegments } from '@/lib/chat'
import type { ChatSettings } from '@/lib/settings'
import type { Channel } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '../ui/primitives'
import { SettingsModal } from './SettingsModal'

interface Props {
  settings: ChatSettings
  update: (p: Partial<ChatSettings>) => void
  models: ModelInfo[]
  agents: AgentInfo[]
  guards: GuardModelInfo[]
  agent: AgentInfo | undefined
  nodeTexts: Record<string, string>
  onNodeText: (node: string, text: string) => void
  nodeDataError: string | null
  channel: Channel | null // null = raw mode (no customer)
  hasThread: boolean
  busy: boolean
  blockedReason: string | null
  onSend: (text: string) => void
  onStop: () => void
  onNewSession: () => void
  onToggleStore: (on: boolean) => void
  onToggleRecordOptOut: (on: boolean) => void
}

export function Composer(p: Props) {
  const [text, setText] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const s = p.settings
  const canSend = !!text.trim() && !p.busy && !p.blockedReason && !p.nodeDataError

  function submit() {
    if (!canSend) return
    p.onSend(text.trim())
    setText('')
    ref.current?.focus()
  }

  const seg = smsSegments(text)
  const summary = [
    `Agent: ${p.agent?.label ?? s.agent ?? '—'}`,
    `Model: ${s.model ?? '—'}`,
    `Reasoning: ${s.reasoningEffort}`,
    s.guardModel
      ? `Guard: ${s.guardModel}${s.guardReasoningEffort !== 'none' ? ` (${s.guardReasoningEffort})` : ''}`
      : null,
    s.store && p.hasThread ? 'Saving to log' : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="border-t border-line bg-surface/80 px-3 pb-3 pt-3 sm:px-5 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-end gap-2 rounded-2xl border border-line-strong bg-surface p-1.5 shadow-sm transition-shadow focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
        <div className="relative min-w-0 flex-1">
          <textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                submit()
              }
            }}
            rows={Math.min(6, Math.max(2, text.split('\n').length))}
            placeholder={
              p.hasThread
                ? 'Type a message as the customer… (Enter to send, Shift+Enter for a new line)'
                : 'Raw mode: no customer selected. The model answers without thread data.'
            }
            className="block w-full resize-none bg-transparent px-3 py-2 pb-5 text-[14.5px] text-fg placeholder:text-faint focus:outline-none"
          />
          {p.channel === 'sms' && text && (
            <span
              className={cn(
                'absolute bottom-0.5 left-3 text-[10.5px]',
                seg.segments > 1 ? 'text-warn' : 'text-faint',
              )}
              title={`${seg.encoding}: ${seg.segments > 1 ? '153' : '160'} per segment for GSM-7, 67/70 for Unicode`}
            >
              {seg.chars} chars · {seg.segments} segment{seg.segments === 1 ? '' : 's'} · {seg.encoding}
            </span>
          )}
        </div>
        {p.busy ? (
          <Button variant="destructive" onClick={p.onStop} className="h-10 shrink-0 rounded-xl px-4">
            <Square className="h-4 w-4" /> Stop
          </Button>
        ) : (
          <Button onClick={submit} disabled={!canSend} className="h-10 shrink-0 rounded-xl px-4">
            <Send className="h-4 w-4" /> Send
          </Button>
        )}
      </div>
      {(p.blockedReason || p.nodeDataError) && (
        <p className="mx-auto mt-1.5 max-w-5xl break-words px-1 text-xs text-danger">{p.blockedReason || p.nodeDataError}</p>
      )}

      <div className="mx-auto mt-2 flex max-w-5xl items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-xs text-muted" title={summary}>
          {summary}
        </span>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={p.onNewSession} title="Clear this conversation and start a new session">
          <Eraser className="h-3.5 w-3.5" /> <span className="hidden sm:inline">New session</span>
          <span className="sr-only sm:hidden">New session</span>
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="shrink-0 rounded-full"
          title="Settings"
          aria-label="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={s}
          update={p.update}
          models={p.models}
          agents={p.agents}
          guards={p.guards}
          agent={p.agent}
          nodeTexts={p.nodeTexts}
          onNodeText={p.onNodeText}
          nodeDataError={p.nodeDataError}
          hasThread={p.hasThread}
          onToggleStore={p.onToggleStore}
          onToggleRecordOptOut={p.onToggleRecordOptOut}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
