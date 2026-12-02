import { useState } from 'react'
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useEnvironment } from '@/hooks/useEnvironment'
import { DEFAULT_ENV, normalizeUrl } from '@/lib/config'
import { Button, Input, Popover, PopoverContent, PopoverTrigger } from './ui/primitives'
import { cn } from '@/lib/utils'

export function EnvSwitcher() {
  const { environments, active, isProduction, setActive, addEnvironment, updateEnvironment, removeEnvironment } =
    useEnvironment()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [prod, setProd] = useState(false)

  const urlValid = /^https?:\/\/[^\s/]+/.test(url.trim())

  function add() {
    if (!urlValid) return
    addEnvironment({ name: name.trim() || normalizeUrl(url), url, production: prod })
    setName('')
    setUrl('')
    setProd(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="inline-flex h-8 max-w-[26rem] items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 text-xs transition-colors hover:border-brand-line">
          {isProduction && (
            <span className="rounded bg-danger-solid px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">prod</span>
          )}
          <span className="truncate font-mono text-fg-soft">{active.url}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[30rem] p-2">
        <p className="px-1 pb-1 text-xs font-semibold uppercase text-muted">Gateway base URL</p>
        <ul className="space-y-0.5">
          {environments.map((e) => (
            <li
              key={e.id}
              className={cn(
                'group flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-hover',
                e.id === active.id && 'bg-brand-soft',
              )}
            >
              <button
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                onClick={() => {
                  setActive(e.id)
                  setOpen(false)
                }}
              >
                <Check className={cn('h-4 w-4 shrink-0', e.id === active.id ? 'opacity-100' : 'opacity-0')} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {e.name}
                    {e.id === DEFAULT_ENV.id && <span className="ml-1 text-xs font-normal text-muted">(VITE_AI_AGENT_URL)</span>}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted">{e.url}</span>
                </span>
              </button>
              {e.id !== DEFAULT_ENV.id && (
                <>
                  <label className="flex items-center gap-1 text-xs text-fg-soft" title="Treat as production">
                    <input
                      type="checkbox"
                      checked={e.production}
                      onChange={(ev) => updateEnvironment(e.id, { production: ev.target.checked })}
                    />
                    prod
                  </label>
                  <button
                    title="Remove"
                    className="rounded p-1 text-faint hover:bg-danger-soft hover:text-danger"
                    onClick={() => removeEnvironment(e.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <form
          className="mt-2 space-y-2 border-t border-line pt-2"
          onSubmit={(ev) => {
            ev.preventDefault()
            add()
          }}
        >
          <p className="px-1 text-xs font-semibold uppercase text-muted">Add URL</p>
          <div className="flex gap-2">
            <Input className="h-8 w-32" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input
              className="h-8 flex-1 font-mono text-xs"
              placeholder="http://localhost:8000"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs text-fg-soft">
              <input type="checkbox" checked={prod} onChange={(e) => setProd(e.target.checked)} />
              This is a production environment
            </label>
            <Button size="sm" type="submit" disabled={!urlValid}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
          <p className="px-1 text-[11px] text-muted">
            An environment is also treated as production when its <code>/health</code> reports <code>env: prod</code>.
          </p>
        </form>
      </PopoverContent>
    </Popover>
  )
}
