import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePref } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

const OPTIONS: { id: ThemePref; icon: typeof Sun; label: string }[] = [
  { id: 'light', icon: Sun, label: 'Light' },
  { id: 'dark', icon: Moon, label: 'Dark' },
  { id: 'system', icon: Monitor, label: 'System' },
]

export function ThemeToggle() {
  const { pref, setPref } = useTheme()
  return (
    <div role="radiogroup" aria-label="Theme" className="flex items-center rounded-full border border-line bg-subtle p-0.5">
      {OPTIONS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          role="radio"
          aria-checked={pref === id}
          title={`${label} theme`}
          onClick={() => setPref(id)}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-full transition-all',
            pref === id ? 'bg-surface text-brand-text shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  )
}
