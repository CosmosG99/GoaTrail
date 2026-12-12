import axios from 'axios'
import { api, getApiBase } from './api'
import { useServerStore } from '@/store/server'
import type { SessionResponse, User } from '@/types'

export interface MobileFileAsset {
  uri: string
  name: string
  mimeType: string
}

export const authApi = {
  healthCheck: (baseUrl?: string) => {
    const target = (baseUrl || useServerStore.getState().serverUrl).replace(/\/+$/, '')
    return axios.get<{ status: string; version: string }>(`${target}/health`, { timeout: 6_000 }).then((r) => r.data)
  },

  login: (email: string, password: string) =>
    api.post<SessionResponse>('/auth/login', { email, password }).then((r) => r.data),

  logout: () => api.post('/auth/logout'),

  logoutEverywhere: () => api.post('/auth/logout-all'),

  wsTicket: () =>
    api.post<{ ticket: string; expires_in: number }>('/auth/ws-ticket').then((r) => r.data.ticket),

  wsUrl: (ticket: string) => {
    const httpBase = getApiBase()
    const wsBase = httpBase.replace(/^http/i, 'ws')
    return `${wsBase}/ws/alerts?ticket=${encodeURIComponent(ticket)}`
  },

  me: () => api.get<User>('/users/me').then((r) => r.data),

  register: (data: {
    email: string
    full_name: string
    password: string
    badge_number?: string
    department?: string
    requested_role?: string
  }) => api.post<{ message: string; request_id: string; status: string }>('/auth/register', data).then((r) => r.data),
}
