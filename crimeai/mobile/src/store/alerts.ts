import { create } from 'zustand'
import type { AlertSeverity } from '@/types'

export interface LiveAlertNotification {
  alert_id: string
  severity: AlertSeverity
  title: string
  alert_type: string
  district: string | null
  received_at: string
}

interface AlertsState {
  unreadCount: number
  wsConnected: boolean
  liveNotifications: LiveAlertNotification[]
  setUnreadCount: (n: number) => void
  setWsConnected: (v: boolean) => void
  pushLiveAlert: (alert: LiveAlertNotification) => void
  clearLiveAlerts: () => void
}

export const useAlertsStore = create<AlertsState>((set) => ({
  unreadCount: 0,
  wsConnected: false,
  liveNotifications: [],
  setUnreadCount: (n) => set({ unreadCount: n }),
  setWsConnected: (v) => set({ wsConnected: v }),
  pushLiveAlert: (alert) =>
    set((s) => ({
      unreadCount: s.unreadCount + 1,
      liveNotifications: [alert, ...s.liveNotifications.slice(0, 19)],
    })),
  clearLiveAlerts: () => set({ liveNotifications: [] }),
}))
