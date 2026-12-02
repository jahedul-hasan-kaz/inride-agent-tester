import type { NodeInput } from './api'

const MAX_NODE_DATA_CHARS = 200_000

/** Skeleton from `fields`: dotted paths become nested objects; list nodes get one sample row. */
export function nodeTemplate(input: NodeInput): string {
  const obj: Record<string, unknown> = {}
  for (const path of input.fields) {
    const parts = path.split('.').filter(Boolean)
    let cur = obj
    parts.forEach((p, i) => {
      if (i === parts.length - 1) {
        if (!(p in cur)) cur[p] = ''
      } else {
        if (typeof cur[p] !== 'object' || cur[p] === null) cur[p] = {}
        cur = cur[p] as Record<string, unknown>
      }
    })
  }
  if (input.list_of_rows) {
    const row = input.fields.length ? obj : { direction: 'inbound', message: '', created_at: '' }
    return JSON.stringify([row], null, 2)
  }
  return JSON.stringify(obj, null, 2)
}

/** Returns an error message, or null when the box is empty or valid. */
export function validateNodeText(text: string, input: NodeInput): string | null {
  if (!text.trim()) return null
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch (e) {
    return `Invalid JSON: ${(e as Error).message}`
  }
  if (input.list_of_rows) {
    if (!Array.isArray(v)) return 'This node is a list of rows: enter a JSON array, e.g. [{ … }].'
  } else if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    return 'Enter a JSON object, e.g. { … }.'
  }
  return null
}

export function buildNodeData(
  texts: Record<string, string> | undefined,
  inputs: NodeInput[],
): { nodeData: Record<string, unknown> | null; error: string | null } {
  const out: Record<string, unknown> = {}
  for (const input of inputs) {
    const text = texts?.[input.node] ?? ''
    if (!text.trim()) continue // empty boxes are left out
    const err = validateNodeText(text, input)
    if (err) return { nodeData: null, error: `Workflow data "${input.node}": ${err}` }
    out[input.node] = JSON.parse(text)
  }
  if (Object.keys(out).length === 0) return { nodeData: null, error: null }
  if (JSON.stringify(out).length > MAX_NODE_DATA_CHARS)
    return { nodeData: null, error: 'Workflow data is over 200,000 characters.' }
  return { nodeData: out, error: null }
}
