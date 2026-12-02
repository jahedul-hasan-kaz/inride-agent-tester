import { useState } from 'react'
import { Bot } from 'lucide-react'
import { EnvSwitcher } from './components/EnvSwitcher'
import { HealthBadge } from './components/HealthBadge'
import { Sidebar } from './components/sidebar/Sidebar'
import { ChatArea } from './components/chat/ChatArea'
import { ApiModeControl } from './components/ApiModeControl'
import { ThemeToggle } from './components/ThemeToggle'
import { useEnvironment } from './hooks/useEnvironment'
import { loadJSON, saveJSON } from './lib/storage'
import type { Channel, SelectedThread } from './lib/types'

export default function App() {
  const { baseUrl } = useEnvironment()
  const [channel, setChannel] = useState<Channel>(() => {
    const c = loadJSON<Channel>('channel', 'sms')
    return c === 'email' ? 'email' : 'sms'
  })
  // Selection is per environment: switching base URL clears it.
  const [selected, setSelected] = useState<{ base: string; thread: SelectedThread } | null>(null)
  const thread = selected && selected.base === baseUrl ? selected.thread : null

  function changeChannel(c: Channel) {
    if (c === channel) return
    setChannel(c)
    saveJSON('channel', c)
    setSelected(null) // switching channel clears the selected thread
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow-sm">
            <Bot className="h-4.5 w-4.5" />
          </span>
          <div className="leading-tight">
            <h1 className="text-[15px] font-semibold tracking-tight">inride AI Agent Tester</h1>
            <p className="text-[11px] text-muted">Chat with the agent gateway and inspect every reply</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <EnvSwitcher />
          <ApiModeControl />
          <HealthBadge />
          <div className="mx-1 h-6 w-px bg-line" />
          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar
          key={baseUrl}
          channel={channel}
          onChannelChange={changeChannel}
          selected={thread}
          onSelect={(t) => setSelected({ base: baseUrl, thread: t })}
        />
        <main className="flex min-w-0 flex-1 flex-col bg-canvas">
          <ChatArea thread={thread} />
        </main>
      </div>
    </div>
  )
}
