import { Routes, Route, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import ProtectedRoute from '@/components/ui/ProtectedRoute'
import AppLayout from '@/components/layout/AppLayout'
import PublicLayout from '@/components/layout/PublicLayout'
import LoginPage from '@/pages/auth/LoginPage'
import LandingPage from '@/pages/auth/LandingPage'
import RequestAccessPage from '@/pages/auth/RequestAccessPage'
import RequestSubmittedPage from '@/pages/auth/RequestSubmittedPage'
import { useSessionBootstrap } from '@/hooks/useAuth'
import { useWebSocket } from '@/hooks/useWebSocket'

// Lazy-load heavy pages
const DashboardPage   = lazy(() => import('@/pages/dashboard/DashboardPage'))
const BanksPage       = lazy(() => import('@/pages/intel/BanksPage'))
const CrimeMapPage    = lazy(() => import('@/pages/crimes/CrimeMapPage'))
const CrimeListPage   = lazy(() => import('@/pages/crimes/CrimeListPage'))
const FIRPage         = lazy(() => import('@/pages/fir/FIRPage'))
const VictimUploadPage = lazy(() => import('@/pages/fir/VictimUploadPage'))
const AlertsPage      = lazy(() => import('@/pages/alerts/AlertsPage'))
const PatrolPage      = lazy(() => import('@/pages/patrol/PatrolPage'))
const IntegrationsPage = lazy(() => import('@/pages/integrations/IntegrationsPage'))
const SimulationPage  = lazy(() => import('@/pages/simulation/SimulationPage'))
const SwarmPage = lazy(() => import('@/pages/swarm/SwarmPage'))
const AdminPage       = lazy(() => import('@/pages/admin/AdminPage'))
const IntelPage       = lazy(() => import('@/pages/intel/IntelPage'))
const LinkAnalysisPage = lazy(() => import('@/pages/intel/LinkAnalysisPage'))
const DossierPage     = lazy(() => import('@/pages/intel/DossierPage'))
const ProfilePage     = lazy(() => import('@/pages/profile/ProfilePage'))

export default function App() {
  useSessionBootstrap()
  // One alert stream for the whole session, not one per page layout.
  useWebSocket()
  return (
    <Routes>
      {/* Public */}
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/request-access" element={<RequestAccessPage />} />
        <Route path="/request-submitted" element={<RequestSubmittedPage />} />
        <Route path="/" element={<LandingPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/evidence" element={<Suspense fallback={<PageLoader />}><VictimUploadPage /></Suspense>} />
          <Route path="/fir/upload" element={<Navigate to="/evidence" replace />} />
          <Route path="/dashboard" element={<Suspense fallback={<PageLoader />}><DashboardPage /></Suspense>} />
          <Route path="/alerts" element={<Suspense fallback={<PageLoader />}><AlertsPage /></Suspense>} />
          <Route path="/profile" element={<Suspense fallback={<PageLoader />}><ProfilePage /></Suspense>} />
        {/* Protected: police and above */}
        <Route element={<ProtectedRoute minimumRole="police" />}>
          <Route path="/patrol" element={<Suspense fallback={<PageLoader />}><PatrolPage /></Suspense>} />
        </Route>

        {/* Protected: analyst and above. Pages that also write (FIR upload) hide those controls below police. */}
        <Route element={<ProtectedRoute minimumRole="analyst" />}>
          <Route path="/banks" element={<Suspense fallback={<PageLoader />}><BanksPage /></Suspense>} />
          <Route path="/crimes" element={<Suspense fallback={<PageLoader />}><CrimeMapPage /></Suspense>} />
          <Route path="/crimes/list" element={<Suspense fallback={<PageLoader />}><CrimeListPage /></Suspense>} />
          <Route path="/fir" element={<Suspense fallback={<PageLoader />}><FIRPage /></Suspense>} />
          <Route path="/integrations" element={<Suspense fallback={<PageLoader />}><IntegrationsPage /></Suspense>} />
          <Route path="/intel" element={<Suspense fallback={<PageLoader />}><IntelPage /></Suspense>} />
          <Route path="/graph" element={<Suspense fallback={<PageLoader />}><LinkAnalysisPage /></Suspense>} />
          <Route path="/cases/:id" element={<Suspense fallback={<PageLoader />}><DossierPage /></Suspense>} />
          <Route path="/swarm" element={<Suspense fallback={<PageLoader />}><SwarmPage /></Suspense>} />
          <Route path="/swarm/:id" element={<Suspense fallback={<PageLoader />}><SwarmPage /></Suspense>} />
          <Route path="/simulation" element={<Suspense fallback={<PageLoader />}><SimulationPage /></Suspense>} />
        </Route>

        {/* Protected: admin only */}
        <Route element={<ProtectedRoute minimumRole="admin" />}>
          <Route path="/admin" element={<Suspense fallback={<PageLoader />}><AdminPage /></Suspense>} />
        </Route>

        </Route>

      </Route>

      {/* 404 fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
