import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { NativeModules, Platform } from 'react-native'
import { create } from 'zustand'

const STORAGE_KEY = 'goatrail-server-url'

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
}

function extractHost(uri?: string | null): string | null {
  if (!uri) return null
  const withoutScheme = uri.replace(/^[a-z]+:\/\//i, '')
  const hostPort = withoutScheme.split('/')[0]
  const host = hostPort.split(':')[0]
  return host || null
}

export function detectDefaultServerUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL
  if (envUrl && envUrl.trim()) return normalizeBaseUrl(envUrl)

  // Match whichever host Metro/Expo Go is already reaching (PC Wi-Fi IP or 127.0.0.1 over adb reverse).
  const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL
  const host =
    extractHost(Constants.expoConfig?.hostUri) ||
    extractHost(Constants.linkingUri) ||
    extractHost(scriptURL)

  if (host) {
    return `http://${host}:8000`
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000'
}

interface ServerState {
  serverUrl: string
  hydrated: boolean
  hydrate: () => Promise<void>
  setServerUrl: (url: string) => Promise<string>
  resetServerUrl: () => Promise<string>
}

export const useServerStore = create<ServerState>((set) => ({
  serverUrl: detectDefaultServerUrl(),
  hydrated: false,

  hydrate: async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY)
      if (saved) {
        set({ serverUrl: normalizeBaseUrl(saved), hydrated: true })
        return
      }
    } catch {
      // Storage unavailable: keep auto-detected URL.
    }
    set({ serverUrl: detectDefaultServerUrl(), hydrated: true })
  },

  setServerUrl: async (raw) => {
    const normalized = normalizeBaseUrl(raw) || detectDefaultServerUrl()
    set({ serverUrl: normalized })
    try {
      await AsyncStorage.setItem(STORAGE_KEY, normalized)
    } catch {
      // Non-fatal
    }
    return normalized
  },

  resetServerUrl: async () => {
    const fallback = detectDefaultServerUrl()
    set({ serverUrl: fallback })
    try {
      await AsyncStorage.removeItem(STORAGE_KEY)
    } catch {
      // Non-fatal
    }
    return fallback
  },
}))
