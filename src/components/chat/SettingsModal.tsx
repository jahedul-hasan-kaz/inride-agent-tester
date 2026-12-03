import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { AgentInfo, GuardModelInfo, ModelInfo, NodeInput } from '@/lib/api'
import { REASONING_HINTS, type ChatSettings, type ReasoningEffort } from '@/lib/settings'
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
  onToggleStore: (on: boolean) => void
  onToggleRecordOptOut: (on: boolean) => void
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
                label="Model guard"
                value={s.guardModel ?? ''}
                onChange={(v) => p.update({ guardModel: v || null })}
                options={[{ value: '', label: 'Off' }, ...p.guards.map((g) => ({ value: g.id, label: g.id }))]}
              />
              {s.guardModel && (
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
            <CheckRow
              label="Saving to log"
              checked={s.store && p.hasThread}
              disabled={!p.hasThread}
              danger
              hint={p.hasThread ? 'Writes the customer message and the reply into the real message log' : 'Pick a customer first'}
              onChange={p.onToggleStore}
            />
            <CheckRow
              label="Recording opt-outs"
              checked={s.recordOptOut}
              danger
              hint="Off: opt-outs are still detected and answered, but nothing is written to the database"
              onChange={p.onToggleRecordOptOut}
            />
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

          <Section title="Sampling">
            <div className="grid gap-3 sm:grid-cols-3">
              <NumField label="temperature" hint="0 to 2" value={s.temperature} min={0} max={2} step={0.1}
                onChange={(v) => p.update({ temperature: v })} />
              <NumField label="top_p" hint="above 0, up to 1" value={s.topP} min={0.01} max={1} step={0.05}
                onChange={(v) => p.update({ topP: v })} />
              <NumField label="top_k" hint="1 to 1000; some servers only" value={s.topK} min={1} max={1000} step={1} integer
                onChange={(v) => p.update({ topK: v })} />
            </div>
            <p className="text-[11px] text-muted">Clear a value to leave it out of the request.</p>
          </Section>

          <Section title="Generation">
            <div className="grid gap-3 sm:grid-cols-2">
              <NumField label="max_tokens" hint="1 to 32000" value={s.maxTokens} min={1} max={32000} step={100} integer
                onChange={(v) => p.update({ maxTokens: v })} />
              <NumField label="empty_retries" hint="Re-asks after an empty reply, 0 to 10" value={s.emptyRetries}
                min={0} max={10} step={1} integer clearable={false}
                onChange={(v) => p.update({ emptyRetries: v ?? 3 })} />
            </div>
          </Section>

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

function CheckRow(props: {
  label: string
  checked: boolean
  disabled?: boolean
  danger?: boolean
  hint: string
  onChange: (v: boolean) => void
}) {
  return (
    <label className={cn('flex items-start gap-2 text-sm', props.disabled && 'opacity-60')}>
      <input
        type="checkbox"
        className="mt-1 accent-current"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span className="min-w-0">
        <span className={cn('text-sm font-medium', props.checked && props.danger && 'text-warn')}>{props.label}</span>
        <span className="block break-words text-[11px] text-muted">{props.hint}</span>
      </span>
    </label>
  )
}

function NumField(props: {
  label: string
  hint: string
  value: number | null
  min: number
  max: number
  step: number
  integer?: boolean
  clearable?: boolean
  onChange: (v: number | null) => void
}) {
  // Local draft so partial input (e.g. "0.") isn't clobbered while typing.
  const [draft, setDraft] = useState(props.value == null ? '' : String(props.value))
  const n = Number(draft)
  const invalid =
    draft !== '' && (Number.isNaN(n) || n < props.min || n > props.max || (props.integer && !Number.isInteger(n)))
  return (
    <label className="block min-w-0">
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-mono font-medium">{props.label}</span>
        {props.clearable !== false && props.value != null && (
          <button
            className="text-[11px] text-brand-text hover:underline"
            onClick={(e) => {
              e.preventDefault()
              setDraft('')
              props.onChange(null)
            }}
          >
            clear
          </button>
        )}
      </span>
      <Input
        type="number"
        className={cn('mt-0.5 h-8', invalid && 'border-danger-line')}
        value={draft}
        min={props.min}
        max={props.max}
        step={props.step}
        placeholder="not set"
        onChange={(e) => {
          const v = e.target.value
          setDraft(v)
          if (v === '') {
            if (props.clearable !== false) props.onChange(null)
            return
          }
          const x = Number(v)
          if (!Number.isNaN(x) && x >= props.min && x <= props.max && (!props.integer || Number.isInteger(x)))
            props.onChange(x)
        }}
      />
      <span className={cn('mt-0.5 block break-words text-[11px]', invalid ? 'text-danger' : 'text-muted')}>{props.hint}</span>
    </label>
  )
}

function Advanced({ s, update }: { s: ChatSettings; update: (p: Partial<ChatSettings>) => void }) {
  let schemaErr: string | null = null
  if (s.responseFormat === 'json_schema') {
    try {
      const v = JSON.parse(s.jsonSchema)
      if (typeof v !== 'object' || v === null || Array.isArray(v)) schemaErr = 'Schema must be a JSON object.'
    } catch (e) {
      schemaErr = (e as Error).message
    }
  }
  const Check = (props: { k: 'useTools' | 'optOutGate' | 'rerouteNoop' | 'stream'; label: string; hint: string }) => (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={s[props.k]} onChange={(e) => update({ [props.k]: e.target.checked })} />
      <span className="min-w-0">
        <span className="font-mono text-xs font-medium">{props.label}</span>
        <span className="block break-words text-[11px] text-muted">{props.hint}</span>
      </span>
    </label>
  )
  return (
    <div className="space-y-3">
      <Check k="useTools" label="use_tools" hint="Off: the agent answers from its prompt alone." />
      <Check k="optOutGate" label="opt_out_gate" hint="Off: skip the opt-out check entirely." />
      <Check k="rerouteNoop" label="reroute_noop" hint="Retry a <NOOP> once on the agent its wording points to." />
      <Check k="stream" label="stream" hint="Server-Sent Events. Off: one JSON response." />
      <label className="block">
        <span className="font-mono text-xs font-medium">stop</span>
        <span className="text-[11px] text-muted"> (one per line, up to 4)</span>
        <textarea
          rows={2}
          className="mt-0.5 w-full rounded border border-line-strong p-1.5 font-mono text-xs"
          value={s.stop.join('\n')}
          onChange={(e) => update({ stop: e.target.value.split('\n').slice(0, 4) })}
        />
      </label>
      <label className="block">
        <span className="font-mono text-xs font-medium">response_format</span>
        <select
          className="mt-0.5 block h-8 w-full rounded border border-line-strong px-1.5 text-sm"
          value={s.responseFormat}
          onChange={(e) => update({ responseFormat: e.target.value as ChatSettings['responseFormat'] })}
        >
          <option value="text">text (default, not sent)</option>
          <option value="json_object">json_object</option>
          <option value="json_schema">json_schema</option>
        </select>
      </label>
      {s.responseFormat === 'json_schema' && (
        <div className="space-y-1">
          <div className="flex gap-2">
            <Input className="h-8 min-w-0 flex-1" value={s.jsonSchemaName} placeholder="name" onChange={(e) => update({ jsonSchemaName: e.target.value })} />
            <label className="flex shrink-0 items-center gap-1 text-xs">
              <input type="checkbox" checked={s.jsonSchemaStrict} onChange={(e) => update({ jsonSchemaStrict: e.target.checked })} /> strict
            </label>
          </div>
          <textarea
            rows={5}
            spellCheck={false}
            className={cn('w-full rounded border p-1.5 font-mono text-xs', schemaErr ? 'border-danger-line' : 'border-line-strong')}
            value={s.jsonSchema}
            onChange={(e) => update({ jsonSchema: e.target.value })}
          />
          {schemaErr && <p className="text-xs text-danger">{schemaErr}</p>}
        </div>
      )}
    </div>
  )
}
