import { loadJSON, saveJSON } from './storage'

export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high'
export type ResponseFormatType = 'text' | 'json_object' | 'json_schema'

export interface ChatSettings {
  agent: string | null
  model: string | null
  guardModel: string | null // null = Off
  reasoningEffort: ReasoningEffort // the conversation model's
  guardReasoningEffort: ReasoningEffort // the guard model's only (Granite Guardian; Llama Guard ignores it)
  temperature: number | null // null = leave out of the request
  topP: number | null
  topK: number | null
  maxTokens: number | null
  emptyRetries: number
  store: boolean
  recordOptOut: boolean
  useTools: boolean
  optOutGate: boolean
  rerouteNoop: boolean
  stop: string[]
  responseFormat: ResponseFormatType
  jsonSchemaName: string
  jsonSchema: string
  jsonSchemaStrict: boolean
  stream: boolean
}

export const DEFAULT_SETTINGS: ChatSettings = {
  agent: null,
  model: null,
  guardModel: null,
  reasoningEffort: 'none',
  guardReasoningEffort: 'none',
  temperature: 0.8,
  topP: 0.95,
  topK: 30,
  maxTokens: 2000,
  emptyRetries: 3,
  store: false,
  recordOptOut: true,
  useTools: true,
  optOutGate: true,
  rerouteNoop: true,
  stop: [],
  responseFormat: 'text',
  jsonSchemaName: 'reply',
  jsonSchema: '{\n  "type": "object",\n  "properties": {}\n}',
  jsonSchemaStrict: false,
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
  if (!Array.isArray(s.stop)) s.stop = []
  return s
}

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
