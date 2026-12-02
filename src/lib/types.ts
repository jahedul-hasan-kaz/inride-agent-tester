export type Channel = 'sms' | 'email'
export type Direction = 'inbound' | 'outbound'

export interface Health {
  status: string
  env: string
  models: string[]
  knowledge_base_entries: number
  customer_records: 'off' | 'ready' | 'unavailable'
  tools: 'off' | 'dry_run' | 'live' | 'no_database'
}

export interface Tenant {
  id: string
  name: string
}

export interface ThreadSummary {
  tenant_id: string
  tenant_name: string | null
  key: string
  name: string | null
  last_at: string
  last_direction: Direction
  last_message: string
}

export interface HistoryMessage {
  id: string
  created_at: string
  direction: Direction
  subject: string | null
  body: string
  sent_by: string | null
  campaign: string | null
}

export interface HistoryPage {
  has_more: boolean
  messages: HistoryMessage[]
}

export interface SelectedThread {
  tenantId: string
  tenantName: string | null
  key: string
  name: string | null
  channel: Channel
}
