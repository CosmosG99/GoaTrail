import { api, getApiBase } from './api'
import type { CrimeSeries, CustodyDeadlineList, RegistryOutput, SwarmResult, SwarmSeed } from '@/types'

export const intelApi = {
  swarmSeeds: () => api.get<SwarmSeed[]>('/intel/swarm/seeds').then((r) => r.data),
  swarm: (crimeId: string, body: { days: number; patrols: number; freeze: boolean; runs?: number }) =>
    api.post<SwarmResult>(`/intel/swarm/${crimeId}`, body).then((r) => r.data),
  series: (activeWithinDays = 30) =>
    api.get<RegistryOutput<CrimeSeries[]>>('/intel/series', { params: { active_within_days: activeWithinDays } }).then((r) => r.data),
  detectSeries: () => api.post('/intel/series/detect').then((r) => r.data),
  custodyDeadlines: () => api.get<CustodyDeadlineList>('/intel/custody-deadlines').then((r) => r.data),
  dailyBriefingUrl: () => `${getApiBase()}/reports/daily-briefing.pdf`,
}
