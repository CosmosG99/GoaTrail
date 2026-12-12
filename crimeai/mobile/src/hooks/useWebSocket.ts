import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authApi } from '@/services'
import { useAlertsStore } from '@/store/alerts'
import { useAuthStore } from '@/store/auth'
import { useServerStore } from '@/store/server'

export function useWebSocket() {
  const token = useAuthStore((s) => s.accessToken)
  const serverUrl = useServerStore((s) => s.serverUrl)
  const setWsConnected = useAlertsStore((s) => s.setWsConnected)
  const pushLiveAlert = useAlertsStore((s) => s.pushLiveAlert)
  const qc = useQueryClient()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!token) {
      setWsConnected(false)
      return
    }
    let closed = false
    let ws: WebSocket | null = null

    const connect = async () => {
      try {
        const ticket = await authApi.wsTicket()
        if (closed) return
        ws = new WebSocket(authApi.wsUrl(ticket))
        ws.onopen = () => setWsConnected(true)
        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data)
            if (msg.type === 'new_alert') {
              pushLiveAlert({
                alert_id: msg.alert_id,
                severity: msg.severity,
                title: msg.title,
                alert_type: msg.alert_type,
                district: msg.district,
                received_at: new Date().toISOString(),
              })
              void qc.invalidateQueries({ queryKey: ['alerts'] })
            }
          } catch {
            // Ignore malformed socket frames
          }
        }
        ws.onclose = () => {
          setWsConnected(false)
          if (!closed) timerRef.current = setTimeout(() => void connect(), 5000)
        }
        ws.onerror = () => ws?.close()
      } catch {
        setWsConnected(false)
        if (!closed) timerRef.current = setTimeout(() => void connect(), 8000)
      }
    }

    void connect()
    return () => {
      closed = true
      if (timerRef.current) clearTimeout(timerRef.current)
      ws?.close()
      setWsConnected(false)
    }
  }, [token, serverUrl, setWsConnected, pushLiveAlert, qc])
}
