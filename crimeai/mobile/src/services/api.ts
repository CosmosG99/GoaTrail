import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/store/auth'
import { useServerStore } from '@/store/server'
import type { SessionResponse } from '@/types'

const CLIENT_HEADER = { 'X-CrimeAI-Client': 'mobile' }

export function getApiBase(): string {
  return `${useServerStore.getState().serverUrl}/api/v1`
}

export const api = axios.create({
  timeout: 30_000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', ...CLIENT_HEADER },
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  config.baseURL = getApiBase()
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshInFlight: Promise<string | null> | null = null

export function refreshSession(): Promise<string | null> {
  refreshInFlight ??= axios
    .post<SessionResponse>(`${getApiBase()}/auth/refresh`, null, {
      withCredentials: true,
      headers: CLIENT_HEADER,
      timeout: 15_000,
    })
    .then(({ data }) => {
      useAuthStore.getState().setSession(data)
      return data.access_token
    })
    .catch(() => {
      useAuthStore.getState().clearSession()
      return null
    })
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (error.response?.status !== 401 || !original || original._retried || isAuthCall) {
      return Promise.reject(error)
    }
    original._retried = true
    const token = await refreshSession()
    if (!token) return Promise.reject(error)
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  },
)

const PROVIDER_NAMES = /gemini|google|googleapis|generativelanguage|vertex/i

export function brandSafe(message: string): string {
  if (!PROVIDER_NAMES.test(message)) return message
  if (/not configured/i.test(message)) return 'The GoaTrail language engine is switched off on this server.'
  return 'The GoaTrail language engine is busy right now. Try again in a few seconds.'
}

export function getErrorMessage(err: unknown): string {
  return brandSafe(rawErrorMessage(err))
}

function rawErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (err.code === 'ERR_NETWORK' || !err.response) {
      return `Cannot reach backend at ${useServerStore.getState().serverUrl}. Check that your phone and computer are on the same Wi-Fi and port 8000 is open.`
    }
    const data = err.response?.data as { message?: string; detail?: unknown } | undefined
    if (data?.message) return data.message
    if (Array.isArray(data?.detail)) return (data.detail as { msg: string }[]).map((d) => d.msg).join('; ')
    if (typeof data?.detail === 'string') return data.detail
    return err.message || 'Request failed'
  }
  return err instanceof Error ? err.message : 'An unexpected error occurred'
}
