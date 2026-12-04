import { loadJSON, saveJSON } from './storage'

export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high'

export interface ChatSettings {
  agent: string | null
  model: string | null
  guardModel: string | null // null = the server's default guard model (used only when the server's guard is on)
  reasoningEffort: ReasoningEffort // the conversation model's
  guardReasoningEffort: ReasoningEffort // the guard model's only (Granite Guardian; Llama Guard ignores it)
  cadenceId: string // '' = not sent; stored on the saved rows when the server writes
  stream: boolean
}

export const DEFAULT_SETTINGS: ChatSettings = {
  agent: null,
  model: null,
  guardModel: null,
  reasoningEffort: 'none',
  guardReasoningEffort: 'none',
  cadenceId: '',
  stream: true,
}

export const REASONING_HINTS: Record<ReasoningEffort, string> = {
  none: 'No reasoning step: fastest replies.',
  low: 'A short reasoning step: small latency cost.',
  medium: 'Balanced reasoning for multi-step questions.',
  high: 'Deepest reasoning: slowest, most tokens.',
}

export function loadSettings(): ChatSettings {
  const saved = loadJSON<Partial<ChatSettings>>('chatSettings', {})
  const s = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) }
  if (typeof s.cadenceId !== 'string') s.cadenceId = ''
  // Keep only current settings: older versions saved switches the server now owns (ai-agent-config).
  const known = Object.keys(DEFAULT_SETTINGS) as (keyof ChatSettings)[]
  return Object.fromEntries(known.map((k) => [k, s[k]])) as unknown as ChatSettings
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function saveSettings(s: ChatSettings) {
  saveJSON('chatSettings', s)
}

/** Workflow node JSON text, per agent → per node. */
export type NodeDataTexts = Record<string, Record<string, string>>

export function loadNodeData(): NodeDataTexts {
  const v = loadJSON<NodeDataTexts>('nodeData', {})
  return v && typeof v === 'object' ? v : {}
}
export function saveNodeData(v: NodeDataTexts) {
  saveJSON('nodeData', v)
}
