import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { AgentInfo, GuardModelInfo, ModelInfo, NodeInput } from '@/lib/api'
import { REASONING_HINTS, UUID_RE, type ChatSettings, type ReasoningEffort } from '@/lib/settings'
import { cn } from '@/lib/utils'
import { Button, Input } from '../ui/primitives'
import { WorkflowPanel } from './WorkflowPanel'

const REASONING: ReasoningEffort[] = ['none', 'low', 'medium', 'high']

export interface SettingsModalProps {
  settings: ChatSettings
  update: (p: Partial<ChatSettings>) => void
  models: ModelInfo[]
  agents: AgentInfo[]
  guards: GuardModelInfo[]
  agent: AgentInfo | undefined
  nodeTexts: Record<string, string>
  onNodeText: (node: string, text: string) => void
  nodeDataError: string | null
  hasThread: boolean
  /** The server's general.is_write: true = writes, false = dry run, null = unknown. */
  serverWrites: boolean | null
  onClose: () => void
}

export function SettingsModal(p: SettingsModalProps) {
  const s = p.settings
  const { onClose } = p

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const model = p.models.find((m) => m.id === s.model)
  const inputs: NodeInput[] = p.agent?.inputs ?? []
  const filled = inputs.filter((i) => (p.nodeTexts[i.node] ?? '').trim()).length

  // Portalled to <body>: the composer bar uses backdrop-blur, which would otherwise trap this fixed overlay.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface text-fg shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3 sm:px-5">
          <h2 id="settings-title" className="text-sm font-semibold">
            Settings
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close settings">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-6 overflow-y-auto p-4 sm:p-5">
          <Section title="Agent & model">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Agent"
                value={s.agent ?? ''}
                onChange={(v) => p.update({ agent: v || null })}
                options={p.agents.map((a) => ({ value: a.id, label: a.label + (a.default ? ' (default)' : '') }))}
                hint={p.agent ? `${p.agent.tools.length} tools · ${p.agent.prompt_tokens.toLocaleString()} prompt tokens` : undefined}
              />
              <SelectField
                label="Model"
                value={s.model ?? ''}
                onChange={(v) => p.update({ model: v || null })}
                options={p.models.map((m) => ({ value: m.id, label: m.id }))}
                hint={model ? `${model.type} · ${model.provider} · ${model.model}` : undefined}
              />
              <SelectField
                label="Guard model"
                value={s.guardModel ?? ''}
                onChange={(v) => p.update({ guardModel: v || null })}
                options={[{ value: '', label: 'Server default' }, ...p.guards.map((g) => ({ value: g.id, label: g.id }))]}
                hint="Used only when the server's guard is on (ai-agent-config general.is_guard_apply)."
              />
              {p.guards.length > 0 && (
                <SelectField
                  label="Guard reasoning"
                  value={s.guardReasoningEffort}
                  onChange={(v) => p.update({ guardReasoningEffort: v as ReasoningEffort })}
                  options={REASONING.map((r) => ({ value: r, label: r }))}
                  hint={
                    s.guardReasoningEffort === 'none'
                      ? 'Fastest (~0.5s). Llama Guard always runs this way.'
                      : 'Granite Guardian only: ~10x slower. The Reasoning field below is for the conversation model.'
                  }
                />
              )}
              <SelectField
                label="Reasoning"
                value={s.reasoningEffort}
                onChange={(v) => p.update({ reasoningEffort: v as ReasoningEffort })}
                options={REASONING.map((r) => ({ value: r, label: r }))}
                hint={REASONING_HINTS[s.reasoningEffort]}
              />
            </div>
          </Section>

          <Section title="Database writes">
            <ServerWrites on={p.serverWrites} />
            <CadenceField value={s.cadenceId} disabled={!p.hasThread} onChange={(v) => p.update({ cadenceId: v })} />
          </Section>

          <Section title={`Workflow data${inputs.length ? ` (${filled}/${inputs.length})` : ''}`}>
            {p.nodeDataError && <p className="text-xs text-danger">{p.nodeDataError}</p>}
            <WorkflowPanel
              agentLabel={p.agent?.label ?? 'selected'}
              inputs={inputs}
              texts={p.nodeTexts}
              onChange={p.onNodeText}
            />
          </Section>

          <p className="rounded-lg border border-line bg-subtle px-3 py-2 text-[11px] text-muted">
            Set on the server, not here: sampling (temperature, top_p, top_k), max_tokens and empty_retries are per
            model; the model guard, saving, tool writes and &lt;NOOP&gt; re-routing are <span className="font-mono">general</span>{' '}
            switches in ai-agent-config.
          </p>

          <Section title="Advanced">
            <Advanced s={s} update={p.update} />
          </Section>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>
      {children}
    </section>
  )
}

function SelectField(props: {
  label: string
  value: string
  options: { value: string; label: string }[]
  hint?: string
  onChange: (v: string) => void
}) {
  return (
    <label className="block min-w-0">
      <span className="block text-xs font-medium">{props.label}</span>
      <select
        className="mt-0.5 block h-9 w-full min-w-0 rounded-lg border border-line-strong bg-surface px-2 text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {props.hint && <span className="mt-0.5 block break-words text-[11px] text-muted">{props.hint}</span>}
    </label>
  )
}

function ServerWrites({ on }: { on: boolean | null }) {
  const text =
    on === true
      ? 'On: each reply and the customer message are saved to the message log, and tools write (bookings, mileage, escalations).'
      : on === false
        ? 'Off (dry run): nothing is saved; tools report what they would write.'
        : 'Unknown: the server has no database or did not report it.'
  return (
    <div className="text-sm">
      <span className={cn('font-medium', on && 'text-warn')}>Server writes: {on === true ? 'on' : on === false ? 'off' : 'unknown'}</span>
      <span className="block break-words text-[11px] text-muted">{text} Set by ai-agent-config general.is_write.</span>
    </div>
  )
}

function CadenceField({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (v: string) => void }) {
  const v = value.trim()
  const invalid = v !== '' && !UUID_RE.test(v)
  return (
    <label className={cn('block', disabled && 'opacity-60')}>
      <span className="font-mono text-xs font-medium">cadence_id</span>
      <span className="text-[11px] text-muted"> (optional)</span>
      <Input
        className={cn('mt-0.5 h-8 font-mono text-xs', invalid && 'border-danger-line')}
        value={value}
        disabled={disabled}
        placeholder="00000000-0000-0000-0000-000000000000"
        onChange={(e) => onChange(e.target.value)}
      />
      <span className={cn('mt-0.5 block text-[11px]', invalid ? 'text-danger' : 'text-muted')}>
        {invalid ? 'Not a UUID: it will not be sent.' : disabled ? 'Pick a customer first.' : 'Stored on the saved rows when the server writes.'}
      </span>
    </label>
  )
}

function Advanced({ s, update }: { s: ChatSettings; update: (p: Partial<ChatSettings>) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={s.stream} onChange={(e) => update({ stream: e.target.checked })} />
      <span className="min-w-0">
        <span className="font-mono text-xs font-medium">stream</span>
        <span className="block break-words text-[11px] text-muted">Server-Sent Events. Off: one JSON response.</span>
      </span>
    </label>
  )
}
