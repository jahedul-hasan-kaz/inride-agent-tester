import type { NodeInput } from '@/lib/api'
import { nodeTemplate, validateNodeText } from '@/lib/workflow'
import { Button } from '../ui/primitives'
import { cn } from '@/lib/utils'

interface Props {
  agentLabel: string
  inputs: NodeInput[]
  texts: Record<string, string>
  onChange: (node: string, text: string) => void
}

export function WorkflowPanel({ agentLabel, inputs, texts, onChange }: Props) {
  if (inputs.length === 0)
    return <p className="p-2 text-sm text-muted">The {agentLabel} agent reads no workflow nodes.</p>
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        Test values for the workflow nodes the <b>{agentLabel}</b> agent reads. A value here wins over looked-up
        data. Empty boxes are left out of the request. Saved per agent.
      </p>
      {inputs.map((input) => {
        const text = texts[input.node] ?? ''
        const err = validateNodeText(text, input)
        return (
          <div key={input.node} className="rounded-md border border-line p-2">
            <div className="mb-1 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">
                  {input.node}
                  <span className="ml-1.5 rounded bg-subtle px-1 text-[10px] font-normal text-fg-soft">
                    {input.list_of_rows ? 'JSON array of rows' : 'JSON object'}
                  </span>
                </div>
                <div className="text-[11px] text-muted">
                  reads: {input.fields.length ? input.fields.join(', ') : 'whole output'} · used by:{' '}
                  {input.used_by.join(', ')}
                </div>
              </div>
              <Button size="sm" variant="outline" className="h-7" onClick={() => onChange(input.node, nodeTemplate(input))}>
                Template
              </Button>
              {text && (
                <Button size="sm" variant="ghost" className="h-7" onClick={() => onChange(input.node, '')}>
                  Clear
                </Button>
              )}
            </div>
            <textarea
              spellCheck={false}
              value={text}
              onChange={(e) => onChange(input.node, e.target.value)}
              placeholder={input.list_of_rows ? '[ { … } ]' : '{ … }'}
              rows={text ? Math.min(12, text.split('\n').length + 1) : 2}
              className={cn(
                'w-full resize-y rounded border bg-canvas p-2 font-mono text-xs focus:outline-none focus:ring-2',
                err ? 'border-danger-line focus:ring-danger-line' : 'border-line focus:ring-brand',
              )}
            />
            {err && <p className="mt-0.5 text-xs text-danger">{err}</p>}
          </div>
        )
      })}
    </div>
  )
}
