import { House, Landmark, ShieldAlert, ShieldCheck, UserRound, Users } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import ThemeButton from '@/components/glass/ThemeButton'
import PortalButton from '@/components/glass/PortalButton'
import { isAuthenticated, useAuthStore } from '@/store/auth'
import BrandLink from './BrandLink'
import JellyNavigation from './JellyNavigation'
import PortalBackdrop from './PortalBackdrop'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/#victim', label: 'Victim', icon: UserRound },
  { to: '/#investigator', label: 'Investigator', icon: ShieldCheck },
  { to: '/#bank', label: 'Bank', icon: Landmark },
  { to: '/#admin', label: 'Admin', icon: Users },
]

export default function PublicLayout() {
  const signedIn = useAuthStore(isAuthenticated)
  const { pathname, hash } = useLocation()
  const isLanding = pathname === '/'
  const current = isLanding ? pathname + hash : ''
  return (
    <div className={`public-shell flex min-h-[100dvh] flex-col text-text-primary${isLanding ? '' : ' relative isolate'}`}>
      {!isLanding && <PortalBackdrop />}
      <header className="glass-chrome sticky top-0 z-30 border-b">
        <div className="site-header mx-auto flex max-w-[100rem] items-center justify-between gap-2 px-2 sm:gap-4 sm:px-8">
          <BrandLink />
          <nav aria-label="Main navigation" className="public-navigation min-w-0">
            <JellyNavigation links={links} current={current} />
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeButton />
            <PortalButton to={signedIn ? '/dashboard' : '/login'} className="min-h-9 whitespace-nowrap !px-2 sm:min-h-11 sm:!px-4">
              {signedIn ? 'Workspace' : <><span className="hidden sm:inline">Portal</span> Login</>}
            </PortalButton>
            <a href="https://cybercrime.gov.in/" className="btn-primary hidden min-h-11 whitespace-nowrap font-semibold lg:inline-flex">
              <ShieldAlert size={18} aria-hidden="true" /> Report Cyber Fraud
            </a>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
