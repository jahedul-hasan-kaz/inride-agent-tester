import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, listFrom, type AgentInfo, type GuardModelInfo, type ModelInfo } from '@/lib/api'
import type { Channel } from '@/lib/types'
import { useApiMode } from './useApiMode'

function useList<T>(baseUrl: string, name: 'models' | 'agents' | 'guard-models') {
  const { prefix, apiMode, apiKey } = useApiMode()
  const key = apiMode ? apiKey : null
  return useQuery({
    queryKey: [name, baseUrl, prefix, key ? 'key' : 'nokey'],
    queryFn: ({ signal }) => listFrom<T>(baseUrl, prefix, name, key, signal),
    enabled: !apiMode || !!apiKey,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
export const useModels = (b: string) => useList<ModelInfo>(b, 'models')
export const useAgents = (b: string) => useList<AgentInfo>(b, 'agents')
export const useGuardModels = (b: string) => useList<GuardModelInfo>(b, 'guard-models')

export function useHealth(baseUrl: string) {
  return useQuery({
    queryKey: ['health', baseUrl],
    queryFn: ({ signal }) => api.health(baseUrl, signal),
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
}

export function useTenants(baseUrl: string) {
  return useQuery({
    queryKey: ['tenants', baseUrl],
    queryFn: ({ signal }) => api.tenants(baseUrl, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })
}

export function useThreads(
  baseUrl: string,
  p: { channel: Channel; tenantId: string | null; customer: string; text: string },
) {
  return useQuery({
    queryKey: ['threads', baseUrl, p.channel, p.tenantId, p.customer, p.text],
    queryFn: ({ signal }) => api.threads(baseUrl, { ...p, limit: 100 }, signal),
    staleTime: 30_000, // cache thread lists for ~30 s
    placeholderData: (prev) => prev,
    retry: 1,
  })
}

export const HISTORY_PAGE_SIZE = 50

export function useHistory(
  baseUrl: string,
  thread: { tenantId: string; key: string; channel: Channel } | null,
) {
  return useInfiniteQuery({
    queryKey: ['history', baseUrl, thread?.tenantId, thread?.key, thread?.channel],
    enabled: !!thread,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      api.history(
        baseUrl,
        { ...thread!, limit: HISTORY_PAGE_SIZE, before: pageParam },
        signal,
      ),
    // Pages are fetched newest-first; each page itself is oldest-first.
    getNextPageParam: (last) =>
      last.has_more && last.messages.length > 0 ? last.messages[0].created_at : undefined,
    staleTime: 30_000,
    retry: 1,
  })
}
