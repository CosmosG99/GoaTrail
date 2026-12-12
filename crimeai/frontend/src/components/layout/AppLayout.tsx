import { Outlet, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import Topbar from './Topbar'
import PortalBackdrop from './PortalBackdrop'
import AlertPanel from '../alerts/AlertPanel'
import ErrorBoundary from '@/components/ui/ErrorBoundary'
import CyberFraudChatbot from '@/components/chat/CyberFraudChatbot'
import { useUIStore } from '@/store/ui'

export default function AppLayout() {
  const location = useLocation()
  const alertPanelOpen = useUIStore((s) => s.alertPanelOpen)
  const reduceMotion = useReducedMotion()

  return (
    <div className="relative isolate flex h-[100dvh] overflow-hidden">
      <PortalBackdrop />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar />

        <main className="flex-1 overflow-auto">
          <ErrorBoundary resetKey={location.pathname}>
            <motion.div key={location.pathname} className="h-full"
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}>
              <Outlet />
            </motion.div>
          </ErrorBoundary>
        </main>
      </div>

      {/* Slide-in alert panel */}
      <AlertPanel open={alertPanelOpen} />
      <CyberFraudChatbot />
    </div>
  )
}
