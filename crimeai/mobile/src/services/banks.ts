import { api } from './api'
import type { BankSummary, ScamRecommendation } from '@/types'

export const banksApi = {
  summaries: () => api.get<BankSummary[]>('/graph/banks').then((r) => r.data),
  recommendationStatus: () =>
    api.get<{ enabled: boolean; provider: string | null }>('/graph/banks/recommendation-status').then((r) => r.data),
  recommend: (bank?: string) =>
    api.post<ScamRecommendation>('/graph/banks/recommend', bank ? { bank } : {}).then((r) => r.data),
}

export const chatApi = {
  status: () => api.get<{ enabled: boolean; model: string | null }>('/nlp/cyber-chat/status').then((r) => r.data),
  send: (message: string, history: Array<{ role: 'user' | 'assistant'; content: string }>) =>
    api
      .post<{ reply: string; refused: boolean; model: string; generated_at: string }>('/nlp/cyber-chat', {
        message,
        history,
      })
      .then((r) => r.data),
}
