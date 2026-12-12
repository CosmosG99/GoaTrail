import { useLocation, Navigate } from 'react-router-dom'
import { CheckCircle2, Copy, Clock, ShieldCheck, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import PortalButton from '@/components/glass/PortalButton'

export default function RequestSubmittedPage() {
  const location = useLocation()
  const requestId = location.state?.requestId

  if (!requestId) {
    return <Navigate to="/login" replace />
  }

  const copyId = () => {
    navigator.clipboard.writeText(requestId)
    toast.success('Request ID copied to clipboard')
  }

  const now = new Date()
  const formattedDate = now.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
  const formattedTime = now.toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  }) + ' IST'

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full max-w-[420px]">
        <div className="auth-card p-8 space-y-6 opacity-0 animate-fade-up">

          {/* Success icon */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-text-primary/20 blur-xl" />
              <div className="relative w-16 h-16 rounded-full bg-text-primary/10 border border-text-primary/20 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-text-primary" />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="text-center">
            <h1 className="mb-1.5 text-2xl font-bold tracking-tight">
              Request Under Review
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed">
              Your access request has been securely submitted<br />
              for administrator review.
            </p>
          </div>

          {/* Request ID */}
          <div className="rounded-xl p-4 border border-border-default bg-bg-tertiary">
            <p className="text-[10px] text-text-secondary mb-1.5 uppercase tracking-[0.15em] font-semibold text-center">
              Request ID
            </p>
            <div className="flex items-center justify-center gap-2">
              <span className="font-mono text-lg text-text-primary font-bold tracking-wide">
                {requestId}
              </span>
              <button
                onClick={copyId}
                className="text-text-secondary hover:text-text-primary transition-colors p-1 rounded hover:bg-bg-tertiary"
                title="Copy Request ID"
                aria-label="Copy Request ID"
              >
                <Copy size={15} />
              </button>
            </div>
          </div>

          {/* Status details */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg p-3 border border-border-default bg-bg-tertiary text-center">
              <p className="text-[9px] text-text-secondary uppercase tracking-wider font-semibold mb-1">
                Current Status
              </p>
              <div className="flex items-center justify-center gap-1.5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-text-primary opacity-60" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-text-primary" />
                </span>
                <span className="text-xs font-semibold text-text-primary uppercase tracking-wider">
                  Pending Review
                </span>
              </div>
            </div>
            <div className="rounded-lg p-3 border border-border-default bg-bg-tertiary text-center">
              <p className="text-[9px] text-text-secondary uppercase tracking-wider font-semibold mb-1">
                Submitted
              </p>
              <p className="text-xs font-medium text-text-primary">
                {formattedDate}
              </p>
              <p className="text-[10px] text-text-secondary">{formattedTime}</p>
            </div>
          </div>

          {/* Status timeline */}
          <div className="rounded-xl p-4 border border-border-default bg-bg-tertiary">
            <div className="space-y-0">
              {/* Step 1: Submitted ✓ */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-5 h-5 rounded-full bg-text-primary/20 border border-text-primary/40 flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3 text-text-primary" />
                  </div>
                  <div className="w-px h-5 bg-text-primary/50" />
                </div>
                <p className="text-xs text-text-primary font-medium pt-0.5">Request Submitted</p>
              </div>

              {/* Step 2: Admin Review (active) */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-5 h-5 rounded-full bg-text-primary/15 border border-text-primary/30 flex items-center justify-center">
                    <Clock className="w-3 h-3 text-text-primary" />
                  </div>
                  <div className="w-px h-5 bg-bg-tertiary" />
                </div>
                <p className="text-xs text-text-primary font-medium pt-0.5">Administrator Review</p>
              </div>

              {/* Step 3: Approved (pending) */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-5 h-5 rounded-full border border-border-default flex items-center justify-center">
                    <ShieldCheck className="w-3 h-3 text-text-secondary" />
                  </div>
                  <div className="w-px h-5 bg-bg-tertiary" />
                </div>
                <p className="text-xs text-text-secondary font-medium pt-0.5">Approved</p>
              </div>

              {/* Step 4: Access Enabled (pending) */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-5 h-5 rounded-full border border-text-primary/40 flex items-center justify-center" />
                </div>
                <p className="text-xs text-text-secondary font-medium pt-0.5">Access Enabled</p>
              </div>
            </div>
          </div>

          {/* Info text */}
          <p className="text-[11px] text-text-secondary text-center leading-relaxed">
            Administrator review is required before your account can access GoaTrail.
            You will be able to log in once your request is approved.
          </p>

          {/* CTA */}
          <div className="relative pt-4">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-border-default/60 to-transparent" />
            <PortalButton to="/login" solid className="min-h-12 w-full">
              <ArrowLeft size={16} />
              Return to Login
            </PortalButton>
          </div>
        </div>
      </div>
    </main>
  )
}
