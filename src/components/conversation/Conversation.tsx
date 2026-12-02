import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, FlaskConical, Mail, MessageSquare } from 'lucide-react'
import { useEnvironment } from '@/hooks/useEnvironment'
import { useHistory } from '@/hooks/queries'
import type { HistoryMessage, SelectedThread } from '@/lib/types'
import { Avatar, Button, Spinner } from '../ui/primitives'
import { MessageBubble, NoopChip, displayBody, historyFooter, isNoop } from './MessageBubble'

interface Props {
  thread: SelectedThread | null
  /** Test-session content rendered after the real history (Part 2). */
  children?: ReactNode
  /** True when the test session has turns (hides the empty state in raw mode). */
  hasTestTurns?: boolean
}

const NEAR_BOTTOM_PX = 80

export function Conversation({ thread, children, hasTestTurns }: Props) {
  const { baseUrl } = useEnvironment()
  const history = useHistory(baseUrl, thread)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const [showJump, setShowJump] = useState(false)
  /** Scroll anchor captured just before older messages are prepended. */
  const anchor = useRef<{ height: number; top: number } | null>(null)

  // Pages arrive newest page first, each page oldest-first: reverse pages, then flatten.
  const messages: HistoryMessage[] = useMemo(
    () => (history.data ? [...history.data.pages].reverse().flatMap((p) => p.messages) : []),
    [history.data],
  )
  const hasOlder = !!history.hasNextPage
  const reachedStart = history.isSuccess && !hasOlder

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    stickToBottom.current = true
    setShowJump(false)
  }, [])

  const loadOlder = useCallback(() => {
    const el = scrollRef.current
    if (!el || !history.hasNextPage || history.isFetchingNextPage) return
    anchor.current = { height: el.scrollHeight, top: el.scrollTop }
    void history.fetchNextPage()
  }, [history])

  // New thread: jump to the newest message.
  useEffect(() => {
    stickToBottom.current = true
    anchor.current = null
  }, [thread?.tenantId, thread?.key, thread?.channel])

  // Keep the visible message in place after older messages are prepended.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el || !anchor.current || history.isFetchingNextPage) return
    el.scrollTop = anchor.current.top + (el.scrollHeight - anchor.current.height)
    anchor.current = null
  }, [messages.length, history.isFetchingNextPage])

  // Auto-scroll whenever content grows (initial load, new test messages,
  // streaming text) unless the user scrolled up.
  useEffect(() => {
    const content = contentRef.current
    if (!content) return
    const ro = new ResizeObserver(() => {
      if (stickToBottom.current && !anchor.current) {
        const el = scrollRef.current
        if (el) el.scrollTop = el.scrollHeight
      }
    })
    ro.observe(content)
    return () => ro.disconnect()
  }, [])

  // Load older automatically when the top sentinel comes into view.
  const sentinelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const s = sentinelRef.current
    const root = scrollRef.current
    if (!s || !root) return
    const io = new IntersectionObserver(
      (entries) => {
        // Only auto-load once the user has actually scrolled (not on first paint).
        if (entries[0].isIntersecting && !stickToBottom.current) loadOlder()
      },
      { root, rootMargin: '200px 0px 0px 0px' },
    )
    io.observe(s)
    return () => io.disconnect()
  }, [loadOlder])

  function onScroll() {
    const el = scrollRef.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
    stickToBottom.current = near
    setShowJump(!near)
  }


  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {thread ? (
        <div className="flex items-center gap-3 border-b border-line bg-surface/80 px-5 py-3 backdrop-blur">
          <Avatar name={thread.name} seed={thread.key} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-base font-semibold">{thread.name || thread.key}</span>
              <span className="truncate rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-fg-soft">
                {thread.tenantName ?? thread.tenantId}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              {thread.channel === 'sms' ? <MessageSquare className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
              <span className="font-mono">{thread.key}</span>
            </div>
          </div>
          {history.isFetching && !history.isFetchingNextPage && <Spinner className="ml-auto h-4 w-4" />}
        </div>
      ) : (
        <div className="flex items-center gap-3 border-b border-line bg-surface/80 px-5 py-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-text">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-semibold">Raw mode</div>
            <div className="text-xs text-muted">No customer selected: plain model testing, no tenant or thread data.</div>
          </div>
        </div>
      )}

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div ref={contentRef} className="mx-auto max-w-5xl space-y-3">
          <div ref={sentinelRef} />
          {!thread ? (
            !hasTestTurns && (
              <div className="flex flex-col items-center justify-center gap-3 py-24 text-center text-muted">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle">
                  <MessageSquare className="h-7 w-7 text-faint" />
                </span>
                <p className="text-sm font-medium text-fg-soft">Pick a customer to see their conversation</p>
                <p className="max-w-sm text-xs">Or type below to test the model in raw mode, without a customer.</p>
              </div>
            )
          ) : history.isPending ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <Spinner /> Loading conversation…
            </div>
          ) : history.isError && messages.length === 0 ? (
            <div className="mx-auto max-w-md rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
              <p className="font-semibold">Could not load the conversation</p>
              <p className="mt-1 break-words opacity-90">{history.error.message}</p>
              <button className="mt-2 text-xs font-medium underline" onClick={() => history.refetch()}>
                Try again
              </button>
            </div>
          ) : (
            <>
              <div className="flex justify-center py-1">
                {hasOlder ? (
                  <Button variant="outline" size="sm" className="rounded-full shadow-sm" onClick={loadOlder} disabled={history.isFetchingNextPage}>
                    {history.isFetchingNextPage ? <Spinner className="h-3 w-3" /> : <ArrowUp className="h-3.5 w-3.5" />}
                    Load older messages
                  </Button>
                ) : reachedStart ? (
                  <span className="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-medium text-muted">
                    Start of the conversation
                  </span>
                ) : null}
              </div>
              {history.isError && (
                <p className="text-center text-xs text-danger">Loading older messages failed: {history.error.message}</p>
              )}
              {messages.length === 0 && (
                <p className="py-6 text-center text-sm text-muted">No messages in this thread yet.</p>
              )}
              {messages.map((m, i) => (
                <Fragment key={m.id}>
                  {dayChanged(messages[i - 1], m) && <DayDivider iso={m.created_at} />}
                  <MessageBubble
                    side={m.direction === 'inbound' ? 'left' : 'right'}
                    subject={m.subject}
                    body={isNoop(m.body) ? <NoopChip /> : displayBody(m.body)}
                    footer={historyFooter(m)}
                  />
                </Fragment>
              ))}
            </>
          )}
          {children}
        </div>
      </div>

      {showJump && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand px-3.5 py-1.5 text-xs font-medium text-white shadow-lg hover:bg-brand-strong"
        >
          <ArrowDown className="h-3.5 w-3.5" /> Newest
        </button>
      )}
    </div>
  )
}

function dayChanged(prev: HistoryMessage | undefined, cur: HistoryMessage) {
  if (!prev) return true
  return new Date(prev.created_at).toDateString() !== new Date(cur.created_at).toDateString()
}

function DayDivider({ iso }: { iso: string }) {
  const d = new Date(iso)
  return (
    <div className="flex justify-center py-2">
      <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-medium text-brand-text">
        {d.toLocaleDateString([], { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}
      </span>
    </div>
  )
}
