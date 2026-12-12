import { useEffect } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useLocation } from 'react-router-dom'
import { GradientWaves } from '@/components/glass/GradientWaves'
import PortalButton from '@/components/glass/PortalButton'
import { LiveOrb } from '@/components/ui/live-orb'
import { useUIStore } from '@/store/ui'
import LandingSections from './LandingSections'

const timeline = [
  { stage: 'Complaint submitted', status: 'Completed', detail: 'The fraud report and transaction receipt were received.' },
  { stage: 'Initial review', status: 'Completed', detail: 'The reported transaction was matched to the complaint.' },
  { stage: 'Investigator assigned', status: 'Completed', detail: 'Panaji Cyber Crime Police Station was assigned to the case.' },
  { stage: 'Bank coordination', status: 'In progress', detail: 'The bank is reviewing the reported transfer.' },
  { stage: 'Fund recovery', status: 'Awaiting response', detail: 'Recovery status will update after the bank responds.' },
]

export default function LandingPage() {
  const dark = useUIStore((state) => state.isDark)
  const reduceMotion = useReducedMotion()
  const { hash, key } = useLocation()

  useEffect(() => {
    const behavior = reduceMotion ? 'instant' : 'smooth'
    if (!hash) {
      window.scrollTo({ top: 0, behavior })
      return
    }
    const target = document.getElementById(hash.slice(1))
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior })
  }, [hash, key, reduceMotion])

  return (
    <main className="landing-surface relative isolate flex-1">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <GradientWaves
          horizonColor={dark ? '#858585' : '#b5b5b5'} waveColor={dark ? '#242424' : '#676767'}
          crestColor={dark ? '#b0b0b0' : '#4d4d4d'}
          lightMode={!dark} speed={0.24} amplitude={2.3} relief={1} lightAngle={120}
          brightness={dark ? 0.9 : 1.12} opacity={dark ? 0.66 : 0.86}
          quality="low" intro={dark} mouseInteraction={false}
        />
        <div className="landing-wash absolute inset-0" />
      </div>

      <div className="landing-hero mx-auto grid w-full max-w-[100rem] items-center gap-10 px-4 py-12 sm:px-8 md:py-16 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
        <section className="mx-auto max-w-4xl text-center">
          <h1 className="text-[clamp(2.55rem,4.25vw,4.55rem)] font-bold leading-[1.06] tracking-[-0.045em]">
            Stop cyber fraud before funds leave the network.
          </h1>
          <p className="mx-auto mt-7 max-w-[52rem] text-base leading-relaxed text-text-secondary sm:text-xl">
            GoaTrail connects victims, police investigators and banks to identify fraud networks, coordinate responses and track fund recovery.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a href="https://cybercrime.gov.in/" className="btn-primary min-h-12 !rounded-[9px] !px-6 font-semibold">
              <ShieldAlert size={19} aria-hidden="true" /> Report Cyber Fraud
            </a>
            <PortalButton to="/evidence" className="min-h-12">Track Complaint</PortalButton>
          </div>
        </section>

        <section aria-label="A live connected orb" className="flex min-h-[30rem] items-center justify-center overflow-hidden py-8 lg:min-h-[34rem] lg:py-0">
          <LiveOrb
            variant="white"
            size={400}
            interactive
            blink
            className="!h-[min(82vw,25rem)] !w-[min(82vw,25rem)] drop-shadow-[0_24px_32px_rgba(0,0,0,0.22)]"
          />
        </section>
      </div>
      <LandingSections />
    </main>
  )
}
