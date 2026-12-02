import { useState } from 'react'
import { Command } from 'cmdk'
import { Building2, Check, ChevronsUpDown } from 'lucide-react'
import type { Tenant } from '@/lib/types'
import { Popover, PopoverContent, PopoverTrigger, Spinner } from '../ui/primitives'
import { cn } from '@/lib/utils'

interface Props {
  tenants: Tenant[] | undefined
  loading: boolean
  error: Error | null
  value: string | null
  onChange: (id: string | null) => void
}

export function DealerPicker({ tenants, loading, error, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const selected = tenants?.find((t) => t.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 text-left text-sm transition-colors hover:border-brand-line"
          aria-label="Dealership"
        >
          <Building2 className="h-4 w-4 shrink-0 text-muted" />
          <span className="min-w-0 flex-1 truncate">
            {loading ? 'Loading dealerships…' : selected ? selected.name : 'All dealerships'}
          </span>
          {loading ? <Spinner className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-4 w-4 text-faint" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0">
        <Command
          className="flex max-h-80 flex-col"
          filter={(itemValue, search) => (itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}
        >
          <Command.Input
            autoFocus
            placeholder="Search dealerships…"
            className="h-10 w-full border-b border-line bg-transparent px-3 text-sm text-fg outline-none placeholder:text-faint"
          />
          <Command.List className="overflow-y-auto p-1">
            {error && <div className="px-2 py-3 text-sm text-danger">Could not load dealerships: {error.message}</div>}
            <Command.Empty className="px-2 py-3 text-sm text-muted">No dealership found.</Command.Empty>
            <Item
              label="All dealerships"
              value="__all__ all dealerships"
              active={value === null}
              onSelect={() => {
                onChange(null)
                setOpen(false)
              }}
            />
            {tenants?.map((t) => (
              <Item
                key={t.id}
                label={t.name}
                sub={t.id}
                value={`${t.name} ${t.id}`}
                active={t.id === value}
                onSelect={() => {
                  onChange(t.id)
                  setOpen(false)
                }}
              />
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function Item(props: { label: string; sub?: string; value: string; active: boolean; onSelect: () => void }) {
  return (
    <Command.Item
      value={props.value}
      onSelect={props.onSelect}
      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm data-[selected=true]:bg-hover"
    >
      <Check className={cn('h-4 w-4 shrink-0', props.active ? 'opacity-100' : 'opacity-0')} />
      <span className="min-w-0">
        <span className="block truncate">{props.label}</span>
        {props.sub && <span className="block truncate font-mono text-[10px] text-faint">{props.sub}</span>}
      </span>
    </Command.Item>
  )
}
