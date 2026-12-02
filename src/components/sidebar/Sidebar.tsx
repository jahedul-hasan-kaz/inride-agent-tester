import { useEffect, useMemo, useState } from 'react'
import { CornerUpLeft, Inbox, Mail, MessageSquare, RefreshCw, Search, TextSearch, X } from 'lucide-react'
import { useEnvironment } from '@/hooks/useEnvironment'
import { useTenants, useThreads } from '@/hooks/queries'
import { useDebounced } from '@/hooks/useDebounced'
import { loadJSON, saveJSON } from '@/lib/storage'
import type { Channel, SelectedThread, ThreadSummary } from '@/lib/types'
import { cn, shortTime } from '@/lib/utils'
import { Avatar, Highlight, Input, Spinner } from '../ui/primitives'
import { DealerPicker } from './DealerPicker'

interface Props {
  channel: Channel
  onChannelChange: (c: Channel) => void
  selected: SelectedThread | null
  onSelect: (t: SelectedThread) => void
}

export function Sidebar({ channel, onChannelChange, selected, onSelect }: Props) {
  const { baseUrl } = useEnvironment()
  const tenants = useTenants(baseUrl)
  const [dealer, setDealer] = useState<string | null>(() => loadJSON<string | null>('dealer', null))
  const [customer, setCustomer] = useState('')
  const [text, setText] = useState('')
  const dCustomer = useDebounced(customer.trim())
  const dText = useDebounced(text.trim())

  function changeDealer(id: string | null) {
    setDealer(id)
    saveJSON('dealer', id)
  }

  // A remembered dealer that no longer exists falls back to "All dealerships".
  useEffect(() => {
    if (dealer && tenants.data && !tenants.data.some((t) => t.id === dealer)) changeDealer(null)
  }, [tenants.data, dealer])

  const dealerReady = !dealer || !!tenants.data?.some((t) => t.id === dealer)
  const threads = useThreads(baseUrl, {
    channel,
    tenantId: dealerReady ? dealer : null,
    customer: dCustomer,
    text: dText,
  })

  // Group by dealership, keeping newest-first order (group order = its newest thread).
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; items: ThreadSummary[] }>()
    for (const t of threads.data ?? []) {
      const g = map.get(t.tenant_id) ?? { name: t.tenant_name ?? t.tenant_id, items: [] }
      g.items.push(t)
      map.set(t.tenant_id, g)
    }
    return [...map.entries()]
  }, [threads.data])

  const count = threads.data?.length ?? 0

  return (
    <aside className="flex h-full w-[22rem] shrink-0 flex-col border-r border-line bg-surface">
      <div className="space-y-2.5 p-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1 text-sm" role="tablist">
          {(['sms', 'email'] as const).map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={channel === c}
              onClick={() => onChannelChange(c)}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-lg px-2 py-1.5 font-medium transition-all',
                channel === c ? 'bg-surface text-brand-text shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              {c === 'sms' ? <MessageSquare className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
              {c === 'sms' ? 'SMS' : 'Email'}
            </button>
          ))}
        </div>
        <DealerPicker
          tenants={tenants.data}
          loading={tenants.isPending}
          error={tenants.error}
          value={dealer}
          onChange={changeDealer}
        />
        <FilterInput
          icon={<Search className="h-4 w-4" />}
          value={customer}
          onChange={setCustomer}
          placeholder={channel === 'sms' ? 'Name or phone number' : 'Name or email address'}
        />
        <FilterInput
          icon={<TextSearch className="h-4 w-4" />}
          value={text}
          onChange={setText}
          placeholder="Message text"
        />
      </div>

      <div className="flex items-center justify-between border-y border-line bg-canvas/60 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
        <span>{threads.data ? `${count}${count >= 100 ? '+' : ''} conversations` : 'Conversations'}</span>
        <button
          className="rounded p-1 hover:bg-hover hover:text-fg"
          onClick={() => threads.refetch()}
          title="Refresh"
          aria-label="Refresh"
        >
          {threads.isFetching ? <Spinner className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {threads.isPending ? (
          <ThreadSkeleton />
        ) : threads.isError ? (
          <div className="m-3 rounded-xl border border-danger-line bg-danger-soft p-3 text-sm text-danger">
            <p className="font-semibold">Could not load conversations</p>
            <p className="mt-1 break-words opacity-90">{threads.error.message}</p>
            <button className="mt-2 text-xs font-medium underline" onClick={() => threads.refetch()}>
              Try again
            </button>
          </div>
        ) : count === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-muted">
            <Inbox className="h-8 w-8 text-faint" />
            No {channel === 'sms' ? 'SMS' : 'email'} conversations match these filters.
          </div>
        ) : (
          groups.map(([tenantId, g]) => (
            <section key={tenantId}>
              <h3 className="sticky top-0 z-10 border-b border-line bg-subtle/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted backdrop-blur">
                {g.name}
              </h3>
              <ul>
                {g.items.map((t) => (
                  <ThreadRow
                    key={`${t.tenant_id}|${t.key}`}
                    t={t}
                    customerQuery={dCustomer}
                    textQuery={dText}
                    active={selected?.tenantId === t.tenant_id && selected.key === t.key}
                    onClick={() =>
                      onSelect({ tenantId: t.tenant_id, tenantName: t.tenant_name, key: t.key, name: t.name, channel })
                    }
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </aside>
  )
}

function FilterInput(props: { icon: React.ReactNode; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint">{props.icon}</span>
      <Input
        className="h-9 rounded-lg bg-canvas pl-9 pr-8"
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.value && (
        <button
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint hover:text-fg"
          onClick={() => props.onChange('')}
          aria-label="Clear"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

function ThreadRow(props: {
  t: ThreadSummary
  customerQuery: string
  textQuery: string
  active: boolean
  onClick: () => void
}) {
  const { t } = props
  const ours = t.last_direction === 'outbound'
  return (
    <li>
      <button
        onClick={props.onClick}
        className={cn(
          'relative flex w-full items-start gap-3 border-b border-line px-3 py-3 text-left transition-colors hover:bg-hover',
          props.active && 'bg-brand-soft hover:bg-brand-soft',
        )}
      >
        {props.active && <span className="absolute inset-y-0 left-0 w-1 rounded-r bg-brand" />}
        <Avatar name={t.name} seed={t.key} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">
              <Highlight text={t.name || t.key} query={props.customerQuery} />
            </span>
            <span className="shrink-0 text-[11px] text-muted" title={new Date(t.last_at).toLocaleString()}>
              {shortTime(t.last_at)}
            </span>
          </div>
          {t.name && (
            <div className="truncate font-mono text-[11px] text-faint">
              <Highlight text={t.key} query={props.customerQuery} />
            </div>
          )}
          <div className="mt-0.5 flex items-start gap-1 text-[13px] text-muted">
            {ours && <CornerUpLeft className="mt-0.5 h-3 w-3 shrink-0 text-brand" aria-label="Sent by us" />}
            <span className={cn('line-clamp-2 break-words', !ours && 'text-fg-soft')}>
              <Highlight text={t.last_message} query={props.textQuery} />
            </span>
          </div>
        </div>
      </button>
    </li>
  )
}

function ThreadSkeleton() {
  return (
    <ul aria-label="Loading conversations" className="animate-pulse">
      {Array.from({ length: 8 }).map((_, i) => (
        <li key={i} className="flex gap-3 border-b border-line px-3 py-3">
          <span className="h-10 w-10 rounded-full bg-subtle" />
          <span className="flex-1 space-y-2 pt-1">
            <span className="block h-3 w-1/2 rounded bg-subtle" />
            <span className="block h-3 w-5/6 rounded bg-subtle" />
          </span>
        </li>
      ))}
    </ul>
  )
}
