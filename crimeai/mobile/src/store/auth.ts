import { create } from 'zustand'
import type { SessionResponse, User, UserRole } from '@/types'

const ROLE_ORDER: Record<UserRole, number> = {
  readonly: 0,
  analyst: 1,
  police: 2,
  admin: 3,
}

interface AuthState {
  accessToken: string | null
  user: User | null
  bootstrapped: boolean
  setSession: (session: SessionResponse) => void
  setUser: (user: User) => void
  clearSession: () => void
  setBootstrapped: (v: boolean) => void
  hasRole: (minRole: UserRole) => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  bootstrapped: false,

  setSession: (session) =>
    set({
      accessToken: session.access_token,
      user: {
        id: session.user_id,
        email: session.email,
        full_name: session.full_name,
        role: session.role,
        badge_number: null,
        department: null,
      },
      bootstrapped: true,
    }),

  setUser: (user) => set({ user }),

  clearSession: () => set({ accessToken: null, user: null, bootstrapped: true }),

  setBootstrapped: (v) => set({ bootstrapped: v }),

  hasRole: (minRole) => {
    const role = get().user?.role
    if (!role) return false
    return ROLE_ORDER[role] >= ROLE_ORDER[minRole]
  },
}))
