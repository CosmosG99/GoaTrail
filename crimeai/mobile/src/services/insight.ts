import { api } from './api'
import type { CaseMap, Dossier, FreezePacket, GraphNode, GraphPayload, LanguageMix, SystemStatus } from '@/types'

export const insightApi = {
  graphOverview: () => api.get<GraphPayload>('/graph/overview').then((r) => r.data),
  graphNeighbourhood: (node: string, depth = 2) =>
    api.get<GraphPayload>('/graph/neighbourhood', { params: { node, depth } }).then((r) => r.data),
  freezePacket: (entityId: string) =>
    api.get<FreezePacket>(`/graph/entities/${entityId}/freeze-packet`).then((r) => r.data),
  caseMap: (crimeId: string) => api.get<CaseMap>(`/graph/case-map/${crimeId}`).then((r) => r.data),
  graphSearch: (q: string) => api.get<GraphNode[]>('/graph/search', { params: { q } }).then((r) => r.data),
  dossier: (crimeId: string) => api.get<Dossier>(`/crimes/${crimeId}/dossier`).then((r) => r.data),
  languages: () => api.get<LanguageMix>('/analytics/languages').then((r) => r.data),
  system: () => api.get<SystemStatus>('/system/status').then((r) => r.data),
}
