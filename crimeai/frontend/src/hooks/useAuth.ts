import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { authApi } from '@/services/auth'
import { getErrorMessage, refreshSession } from '@/services/api'
import { isAuthenticated, useAuthStore } from '@/store/auth'

/** On first load, trade the refresh cookie (if any) for an access token before rendering protected routes. */
export function useSessionBootstrap() {
  const bootstrapped = useAuthStore((s) => s.bootstrapped)
  useEffect(() => {
    if (bootstrapped) return
    const { user, markBootstrapped } = useAuthStore.getState()
    if (!user) {
      markBootstrapped()
      return
    }
    refreshSession().finally(markBootstrapped)
  }, [bootstrapped])
  return bootstrapped
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  const navigate = useNavigate()
  const { state } = useLocation()
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => authApi.login(email, password),
    onSuccess: (session) => {
      setSession(session)
      const from = state?.from
      const path = typeof from === 'string' && /^\/(?![/\\])/.test(from) && !from.includes('\\')
        ? from
        : '/dashboard'
      navigate(path, { replace: true })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: (_response, error) => {
      // Leave the protected route before clearing auth, so its redirect does not set a return path.
      flushSync(() => navigate('/login', { replace: true }))
      clearSession()
      queryClient.clear()
      if (error) toast.error('Logged out on this device. The server session could not be ended.')
      else toast.success('Signed out')
    },
  })
}

export function useCurrentUser() {
  const authenticated = useAuthStore(isAuthenticated)
  const setUser = useAuthStore((s) => s.setUser)
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const user = await authApi.me()
      setUser(user)
      return user
    },
    enabled: authenticated,
    staleTime: 5 * 60_000,
  })
}
