import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Bell, ChevronDown, FileText, FlaskConical, Landmark, LayoutDashboard, Map,
  Navigation, Network, Orbit, Plug, Radar, Users,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAlertsStore } from '@/store/alerts'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/utils'
import JellyNavigation from './JellyNavigation'

const pages = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/crimes', icon: Map, label: 'Cyber Fraud Map', roles: ['analyst', 'police', 'admin'] },
  { to: '/intel', icon: Radar, label: 'Intelligence', roles: ['analyst', 'police', 'admin'] },
  { to: '/graph', icon: Network, label: 'Link Analysis', roles: ['analyst', 'police', 'admin'] },
  { to: '/banks', icon: Landmark, label: 'Banks', roles: ['analyst', 'police', 'admin'] },
  { to: '/fir', icon: FileText, label: 'FIR Analysis', roles: ['analyst', 'police', 'admin'] },
  { to: '/evidence', icon: FileText, label: 'Supporting Evidence' },
  { to: '/alerts', icon: Bell, label: 'Alerts' },
  { to: '/patrol', icon: Navigation, label: 'Patrol Routes', roles: ['police', 'admin'] },
  { to: '/integrations', icon: Plug, label: 'Integrations', roles: ['analyst', 'police', 'admin'] },
  { to: '/swarm', icon: Orbit, label: 'Swarm', roles: ['analyst', 'police', 'admin'] },
  { to: '/simulation', icon: FlaskConical, label: 'Simulation', roles: ['analyst', 'admin'] },
  { to: '/admin', icon: Users, label: 'Admin Panel', roles: ['admin'] },
]

export default function PortalNavigation() {
  const role = useAuthStore((state) => state.user?.role ?? 'readonly')
  const connected = useAlertsStore((state) => state.wsConnected)
  const { pathname } = useLocation()
  const visible = pages.filter(({ roles }) => !roles || roles.includes(role))
  const activePage = visible.find(({ to }) => pathname === to || pathname.startsWith(to + '/'))
  const shortcuts = visible.slice(0, 5)
  if (activePage && !shortcuts.includes(activePage)) shortcuts[shortcuts.length - 1] = activePage

  return (
    <nav aria-label="Workspace" className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
      <JellyNavigation links={shortcuts} current={activePage?.to ?? ''} className="flex-1" />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="glass-nav-trigger btn-secondary min-h-9 shrink-0 !rounded-full !px-2 !py-1.5 sm:!px-3">
          <span className="sr-only lg:not-sr-only">All pages</span><ChevronDown size={14} aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12}
            className="glass-panel nav-menu z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-56 overflow-y-auto rounded-xl border p-1.5">
            {visible.map(({ to, icon: Icon, label }) => {
              const active = pathname === to || pathname.startsWith(to + '/')
              return (
                <DropdownMenu.Item key={to} asChild>
                  <NavLink to={to} className={cn('flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none data-[highlighted]:bg-bg-hover', active && 'bg-bg-tertiary font-semibold')}>
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </NavLink>
                </DropdownMenu.Item>
              )
            })}
            <DropdownMenu.Separator className="my-1 border-t border-border-default" />
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-text-secondary">
              <span aria-hidden="true" className={cn('h-2 w-2 rounded-full border border-current', connected && 'bg-current')} />
              {connected ? 'Live feed active' : 'Live feed disconnected'}
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </nav>
  )
}
