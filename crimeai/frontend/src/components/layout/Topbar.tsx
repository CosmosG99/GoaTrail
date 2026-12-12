import { Bell, LoaderCircle, LogOut, User } from 'lucide-react'
import { useAlertsStore } from '@/store/alerts'
import { useAuthStore } from '@/store/auth'
import { useUIStore } from '@/store/ui'
import { useLogout } from '@/hooks/useAuth'
import { Link } from 'react-router-dom'
import { SpecularButton } from '@/components/glass/SpecularButton'
import ThemeButton from '@/components/glass/ThemeButton'
import PortalNavigation from './PortalNavigation'
import BrandLink from './BrandLink'
import { roleLabel } from '@/utils'

export default function Topbar() {
  const unreadCount = useAlertsStore((s) => s.unreadCount)
  const toggleAlertPanel = useUIStore((s) => s.toggleAlertPanel)
  const isDark = useUIStore((s) => s.isDark)
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()

  return (
    <header className="glass-chrome site-header z-30 flex shrink-0 items-center gap-1.5 border-b px-2 sm:gap-3 sm:px-5">
        <BrandLink />
        <PortalNavigation />

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <ThemeButton />

          <SpecularButton
            size="sm" radius={8} tintOpacity={0.08}
            tint={isDark ? '#fff' : '#090909'} lineColor={isDark ? '#fff' : '#181818'}
            textColor={isDark ? '#f5f5f5' : '#171717'} baseColor={isDark ? '#525252' : '#a3a3a3'}
            onClick={toggleAlertPanel}
            className="header-icon !p-0"
            aria-label="Alerts"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-text-primary px-0.5 text-2xs font-bold text-bg-primary">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </SpecularButton>

          <div className="flex shrink-0 items-center gap-0.5 border-l border-border-default pl-1 sm:gap-1 sm:pl-2">
            <Link to="/profile" className="btn-ghost h-9 !px-1 sm:!px-2">
              <User size={16} className="hidden md:block" aria-hidden="true" />
              {user && <span className="whitespace-nowrap text-[11px] font-medium sm:text-xs">{roleLabel(user.role)}</span>}
            </Link>
            <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}
              aria-busy={logout.isPending}
              className="btn-secondary h-9 shrink-0 justify-center gap-1 whitespace-nowrap !px-2 text-xs sm:gap-2 sm:!px-3">
              {logout.isPending
                ? <LoaderCircle size={15} aria-hidden="true" className="motion-safe:animate-spin" />
                : <LogOut size={15} aria-hidden="true" />}
              Log out
            </button>
          </div>
        </div>
    </header>
  )
}
