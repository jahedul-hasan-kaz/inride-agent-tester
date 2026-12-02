import { useMemo, useRef, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useAgents, useGuardModels, useModels } from '@/hooks/queries'
import { useApiMode } from '@/hooks/useApiMode'
import { useChatSession, type SendContext } from '@/hooks/useChatSession'
import { useEnvironment } from '@/hooks/useEnvironment'
import { loadNodeData, loadSettings, saveNodeData, saveSettings, type ChatSettings } from '@/lib/settings'
import type { SelectedThread } from '@/lib/types'
import { buildNodeData } from '@/lib/workflow'
import { Conversation } from '../conversation/Conversation'
import { Composer } from './Composer'
import { TestSession } from './TestSession'

export function ChatArea({ thread }: { thread: SelectedThread | null }) {
  const { baseUrl, isProduction } = useEnvironment()
  const { apiMode, apiKey } = useApiMode()
  const models = useModels(baseUrl)
  const agents = useAgents(baseUrl)
  const guards = useGuardModels(baseUrl)

  const [saved, setSaved] = useState<ChatSettings>(loadSettings)
  const [nodeTexts, setNodeTexts] = useState(loadNodeData)
  const confirmed = useRef(new Set<string>())

  const update = (p: Partial<ChatSettings>) =>
    setSaved((prev) => {
      const next = { ...prev, ...p }
      saveSettings(next)
      return next
    })

  // A saved model / agent / guard that no longer exists falls back to a default or "off".
  const supportedGuards = useMemo(() => (guards.data ?? []).filter((g) => g.supported), [guards.data])
  const settings: ChatSettings = useMemo(() => {
    const s = { ...saved }
    if (models.data && !models.data.some((m) => m.id === s.model)) s.model = models.data[0]?.id ?? null
    if (agents.data && !agents.data.some((a) => a.id === s.agent))
      s.agent = (agents.data.find((a) => a.default) ?? agents.data[0])?.id ?? null
    if (guards.data && s.guardModel && !supportedGuards.some((g) => g.id === s.guardModel)) s.guardModel = null
    return s
  }, [saved, models.data, agents.data, guards.data, supportedGuards])

  const agent = agents.data?.find((a) => a.id === settings.agent)
  const agentTexts = nodeTexts[settings.agent ?? ''] ?? {}
  const { nodeData, error: nodeDataError } = buildNodeData(agentTexts, agent?.inputs ?? [])

  const resetKey = `${baseUrl}|${thread?.tenantId}|${thread?.key}|${thread?.channel}`
  const session = useChatSession(resetKey)

  const ctx: SendContext = { baseUrl, apiMode, apiKey, thread, settings, nodeData }

  const storeOn = settings.store && !!thread

  let blockedReason: string | null = null
  if (apiMode && !apiKey) blockedReason = 'API mode: enter an API key in the header first.'
  else if (models.isError) blockedReason = `Could not load models: ${models.error.message}`
  else if (!settings.model) blockedReason = models.isPending ? 'Loading models…' : 'No model available.'

  /** In production, confirm the first time a database-writing option is switched on. */
  function confirmWrite(flag: 'store' | 'recordOptOut', on: boolean): boolean {
    if (!on || !isProduction || confirmed.current.has(flag)) return true
    const msg =
      flag === 'store'
        ? 'This is PRODUCTION.\n\n"Saving to log" writes your test message and the agent reply into the real dealership message log.\n\nTurn it on?'
        : 'This is PRODUCTION.\n\n"Recording opt-outs" writes opt-outs and do-not-contact records to the real database when a message looks like STOP / unsubscribe / wrong number.\n\nTurn it on?'
    const ok = window.confirm(msg)
    if (ok) confirmed.current.add(flag)
    return ok
  }

  const prodWrites = isProduction && (storeOn || settings.recordOptOut)

  return (
    <div className="flex h-full min-h-0 flex-col">
      {prodWrites && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-warn-line bg-warn-soft px-4 py-1.5 text-xs text-warn">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            <b>Production:</b>{' '}
            {[
              storeOn && 'Saving to log is ON (messages are written to the real message log)',
              settings.recordOptOut && 'Recording opt-outs is ON (opt-out messages write do-not-contact records)',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {settings.recordOptOut && (
            <button className="ml-auto shrink-0 underline" onClick={() => update({ recordOptOut: false })}>
              Turn off opt-out recording
            </button>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Conversation thread={thread} hasTestTurns={session.turns.length > 0}>
          <TestSession turns={session.turns} storeOn={storeOn} busy={session.busy} onRetry={() => session.retry(ctx)} />
        </Conversation>
      </div>
      <Composer
        settings={settings}
        update={update}
        models={models.data ?? []}
        agents={agents.data ?? []}
        guards={supportedGuards}
        agent={agent}
        nodeTexts={agentTexts}
        onNodeText={(node, text) =>
          setNodeTexts((prev) => {
            const a = settings.agent ?? ''
            const next = { ...prev, [a]: { ...(prev[a] ?? {}), [node]: text } }
            saveNodeData(next)
            return next
          })
        }
        nodeDataError={nodeDataError}
        channel={thread?.channel ?? null}
        hasThread={!!thread}
        busy={session.busy}
        blockedReason={blockedReason}
        onSend={(text) => session.send(ctx, text)}
        onStop={session.stop}
        onNewSession={() => {
          // Turns already written to the message log stay there; clearing only removes them from this view.
          const savedTurns = session.turns.filter((t) => t.stored).length
          if (savedTurns > 0 && !window.confirm(
            `${savedTurns} turn${savedTurns === 1 ? ' is' : 's are'} already saved in the message log.\n\nClearing removes them from this view only. Start a new session?`,
          )) return
          session.reset()
        }}
        onToggleStore={(on) => confirmWrite('store', on) && update({ store: on })}
        onToggleRecordOptOut={(on) => confirmWrite('recordOptOut', on) && update({ recordOptOut: on })}
      />
    </div>
  )
}
