/**
 * UI Zustand store for the theme and global panels.
 */
import { create } from 'zustand'

interface UIState {
  globalLoading: boolean
  alertPanelOpen: boolean
  isDark: boolean

  toggleTheme: () => void
  setGlobalLoading: (v: boolean) => void
  toggleAlertPanel: () => void
}

const THEME_KEY = 'crimeai-theme'

export const useUIStore = create<UIState>()((set) => ({
  globalLoading: false,
  alertPanelOpen: false,
  // public/theme-init.js applies the saved choice before first paint; the class is the source of truth.
  isDark: document.documentElement.classList.contains('dark'),

  toggleTheme: () => set((s) => {
    const next = !s.isDark
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.style.colorScheme = next ? 'dark' : 'light'
    try {
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
    } catch {
      // Private mode or blocked storage: the choice lasts for this tab only.
    }
    return { isDark: next }
  }),
  setGlobalLoading: (v) => set({ globalLoading: v }),
  toggleAlertPanel: () => set((s) => ({ alertPanelOpen: !s.alertPanelOpen })),
}))
