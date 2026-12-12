import { api } from './api'
import type { MobileFileAsset } from './auth'
import type { AuditLogListResponse, Connector, ImportReport, ProfileChangeRequestResponse, User, UserListResponse, UserStatsResponse } from '@/types'

export const adminApi = {
  getStats: () => api.get<UserStatsResponse>('/users/stats').then((r) => r.data),
  getAccessRequests: (params?: { limit?: number; offset?: number; account_status?: string }) =>
    api.get<UserListResponse>('/users/requests', { params }).then((r) => r.data),
  approveAccessRequest: (id: string) => api.patch<User>(`/users/requests/${id}/approve`).then((r) => r.data),
  rejectAccessRequest: (id: string, reason?: string) =>
    api.patch<User>(`/users/requests/${id}/reject`, { reason }).then((r) => r.data),
  getUsers: (params?: { limit?: number; offset?: number }) =>
    api.get<UserListResponse>('/users/', { params }).then((r) => r.data),
  updateUser: (id: string, changes: Partial<Pick<User, 'role' | 'is_active'>>) =>
    api.patch<User>(`/users/${id}`, changes).then((r) => r.data),
  suspendUser: (id: string) => api.patch<User>(`/users/${id}/suspend`).then((r) => r.data),
  reactivateUser: (id: string) => api.patch<User>(`/users/${id}/reactivate`).then((r) => r.data),
  resetPassword: (id: string, password: string) => api.put(`/users/${id}/password`, { password }),
  getAuditLogs: (params?: { limit?: number; offset?: number }) =>
    api.get<AuditLogListResponse>('/users/audit-logs', { params }).then((r) => r.data),
  profileChangeRequests: () =>
    api.get<{ items: ProfileChangeRequestResponse[] }>('/users/profile/change-requests').then((r) => r.data),
}

export const integrationsApi = {
  connectors: () => api.get<Connector[]>('/integrations/').then((r) => r.data),
  importFile: (path: '/integrations/cctns/import' | '/integrations/ncrp/import', asset: MobileFileAsset) => {
    const form = new FormData()
    form.append('file', { uri: asset.uri, name: asset.name, type: asset.mimeType } as unknown as Blob)
    return api.post<ImportReport>(path, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data)
  },
}
