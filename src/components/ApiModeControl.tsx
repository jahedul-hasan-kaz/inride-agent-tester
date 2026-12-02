import { KeyRound } from 'lucide-react'
import { useApiMode } from '@/hooks/useApiMode'
import { Input, Popover, PopoverContent, PopoverTrigger } from './ui/primitives'
import { cn } from '@/lib/utils'

export function ApiModeControl() {
  const { apiMode, apiKey, setApiMode, setApiKey } = useApiMode()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors',
            apiMode ? 'border-brand-line bg-brand-soft text-brand-text' : 'border-line-strong bg-surface text-fg-soft',
          )}
        >
          <KeyRound className="h-3.5 w-3.5" />
          {apiMode ? `API mode${apiKey ? '' : ' (no key)'}` : 'Playground'}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-2 p-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={apiMode} onChange={(e) => setApiMode(e.target.checked)} />
          <span>
            <b>API mode</b>: send chat to <code>/v1/*</code> with an API key
          </span>
        </label>
        <Input
          type="password"
          autoComplete="off"
          placeholder="API key"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          disabled={!apiMode}
        />
        <p className="text-[11px] text-muted">
          The key is kept in this tab only (memory + sessionStorage) and is cleared when the tab closes. Customer
          lookups always use the playground routes.
        </p>
      </PopoverContent>
    </Popover>
  )
}
