import { useState } from 'react'
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react'
import { useHealth } from '@/hooks/queries'
import { useEnvironment } from '@/hooks/useEnvironment'
import { ApiError } from '@/lib/api'
import { Popover, PopoverContent, PopoverTrigger, Spinner } from './ui/primitives'
import { cn } from '@/lib/utils'

export const CORS_HINT =
  "The service may require Cloud Run authentication, or this app's origin is not in the service's `playground.cors_origins` setting. Ask the backend team."

export function HealthBadge() {
  const { baseUrl } = useEnvironment()
  const health = useHealth(baseUrl)
  const [open, setOpen] = useState(false)

  if (health.isPending) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-fg-soft">
        <Spinner className="h-3 w-3" /> Checking…
      </span>
    )
  }

  const err = health.error
  const ok = !err && health.data
  const toolsWarn = ok && (health.data.tools === 'live' || health.data.tools === 'no_database')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium',
            ok
              ? 'border-good-line bg-good-soft text-good'
              : 'border-danger-line bg-danger-soft text-danger',
          )}
        >
          {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
          {ok ? (
            <>
              Connected · env <b>{health.data.env}</b> · tools{' '}
              <b className={cn(toolsWarn && 'text-warn')}>{health.data.tools}</b>
            </>
          ) : (
            <>Not connected</>
          )}
          {health.isFetching && <Spinner className="ml-1 h-3 w-3" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-3 text-sm">
        {ok ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted">status</dt>
            <dd>{health.data.status}</dd>
            <dt className="text-muted">env</dt>
            <dd>{health.data.env}</dd>
            <dt className="text-muted">tools</dt>
            <dd>{health.data.tools}</dd>
            <dt className="text-muted">customer records</dt>
            <dd>{health.data.customer_records}</dd>
            <dt className="text-muted">knowledge base</dt>
            <dd>{health.data.knowledge_base_entries} entries</dd>
            <dt className="text-muted">models</dt>
            <dd className="break-words">{health.data.models.join(', ') || '—'}</dd>
          </dl>
        ) : (
          <div className="space-y-2">
            <p className="font-medium text-danger">{err?.message ?? 'Unknown error'}</p>
            {err instanceof ApiError && err.status > 0 && (
              <p className="text-xs text-muted">
                HTTP {err.status} · {err.type}
                {err.code ? ` · ${err.code}` : ''}
              </p>
            )}
            <p className="text-fg-soft">{CORS_HINT}</p>
          </div>
        )}
        <button
          onClick={() => health.refetch()}
          className="mt-3 inline-flex items-center gap-1 text-xs text-brand-text hover:underline"
        >
          <RefreshCw className="h-3 w-3" /> Check again
        </button>
      </PopoverContent>
    </Popover>
  )
}
