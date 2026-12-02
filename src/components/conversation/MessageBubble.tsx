import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BanIcon, ChevronDown, ChevronUp } from 'lucide-react'
import { cn, fullTime } from '@/lib/utils'

export const NOOP = '<NOOP>'

export function isNoop(text: string | null | undefined) {
  return (text ?? '').trim() === NOOP
}

/** Muted chip shown instead of the literal `<NOOP>` reply. */
export function NoopChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-line-strong bg-subtle px-2.5 py-0.5 text-xs font-medium italic text-muted">
      <BanIcon className="h-3 w-3" /> No reply sent
    </span>
  )
}

/** Some stored emails contain HTML. Convert to readable text without injecting HTML. */
export function displayBody(body: string): string {
  if (!/<\/?(p|br|div|html|body|table|span|a)\b/i.test(body)) return body
  try {
    const withBreaks = body.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
    const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
    return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
  } catch {
    return body
  }
}

interface Props {
  side: 'left' | 'right'
  subject?: string | null
  body: ReactNode
  footer?: ReactNode
  /** history = stored messages; test = this session's turns */
  tone?: 'history' | 'test'
  /** Clamp long bodies with a "See more" toggle. */
  collapsible?: boolean
  className?: string
}

const CLAMP_PX = 132

export function MessageBubble({ side, subject, body, footer, tone = 'history', collapsible = true, className }: Props) {
  const right = side === 'right'
  const bodyRef = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!collapsible || !el) return
    setOverflowing(el.scrollHeight > CLAMP_PX + 8)
  }, [body, collapsible])

  const clamp = collapsible && overflowing && !expanded

  const bubble = right
    ? tone === 'test'
      ? 'rounded-br-md bg-bubble-test-out text-bubble-test-out-fg'
      : 'rounded-br-md bg-bubble-out text-bubble-out-fg'
    : tone === 'test'
      ? 'rounded-bl-md bg-bubble-in text-bubble-in-fg ring-2 ring-brand/40 ring-offset-2 ring-offset-canvas'
      : 'rounded-bl-md bg-bubble-in text-bubble-in-fg'

  return (
    <div className={cn('group flex', right ? 'justify-end' : 'justify-start', className)}>
      <div className={cn('flex min-w-0 max-w-[min(42rem,78%)] flex-col', right ? 'items-end' : 'items-start')}>
        <div className={cn('relative rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed shadow-sm', bubble)}>
          {subject && (
            <div className="mb-1.5 border-b border-current/15 pb-1.5 text-[13px] font-semibold opacity-90">{subject}</div>
          )}
          <div
            ref={bodyRef}
            className={cn('whitespace-pre-wrap break-words', clamp && 'overflow-hidden')}
            style={clamp ? { maxHeight: CLAMP_PX, maskImage: 'linear-gradient(to bottom, #000 70%, transparent)' } : undefined}
          >
            {body}
          </div>
          {collapsible && overflowing && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 inline-flex items-center gap-0.5 text-xs font-medium opacity-70 hover:opacity-100"
            >
              {expanded ? (
                <>
                  See less <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  See more <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
          )}
        </div>
        {footer && <div className={cn('mt-1 px-1 text-[11.5px] text-muted', right && 'text-right')}>{footer}</div>}
      </div>
    </div>
  )
}

export function historyFooter(m: {
  created_at: string
  direction: 'inbound' | 'outbound'
  campaign: string | null
  sent_by: string | null
}) {
  const extra = m.campaign ? m.campaign : m.sent_by ? `by ${m.sent_by}` : null
  return (
    <>
      <time dateTime={m.created_at}>{fullTime(m.created_at)}</time>
      <span className="font-medium"> · {m.direction === 'inbound' ? 'Received' : 'Sent'}</span>
      {extra && <span className="opacity-80"> · {extra}</span>}
    </>
  )
}
