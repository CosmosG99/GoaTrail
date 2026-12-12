import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ListFilter, ShieldAlert } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useLocation } from 'react-router-dom'
import { GradientWaves } from '@/components/glass/GradientWaves'
import PortalButton from '@/components/glass/PortalButton'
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
  const [expanded, setExpanded] = useState(false)
  const reference = useRef<HTMLInputElement>(null)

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

  function focusComplaint() {
    reference.current?.focus({ preventScroll: true })
    reference.current?.scrollIntoView({ block: 'center' })
  }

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
            <PortalButton onClick={focusComplaint} className="min-h-12">Track Complaint</PortalButton>
          </div>
        </section>

        <section aria-labelledby="track-heading" className="public-card mx-auto w-full max-w-[38rem] min-w-0 rounded-2xl border border-border-default p-5 sm:p-7 lg:mx-0 lg:max-w-none">
          <div className="flex items-center justify-between gap-3">
            <h2 id="track-heading" className="text-2xl font-bold tracking-tight">Track Complaint</h2>
            <ListFilter size={21} aria-hidden="true" />
          </div>
          <p id="sample-description" className="mt-2 text-text-secondary">Sample case progress and bank coordination timeline.</p>

          <label htmlFor="complaint-reference" className="mt-5 block font-semibold">Complaint Reference</label>
          <input ref={reference} id="complaint-reference" aria-describedby="sample-description" value="CS-2026-00142" readOnly
            className="input mt-1 min-h-11 !rounded-[9px] font-mono" />
          <p className="mt-1 text-sm text-text-secondary">Last updated <time dateTime="2026-12-11">11 December 2026</time></p>

          <div className="mt-5 rounded-xl border border-border-default bg-bg-secondary/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs sm:text-sm">CS-2026-00142 · UPI Fraud</p>
              <p className="rounded-full bg-text-primary px-2.5 py-1 text-xs font-semibold text-bg-primary">Under Investigation</p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border-default pt-3 text-sm sm:gap-5">
              <div>
                <dt className="text-text-secondary">Reported Amount</dt>
                <dd className="mt-1 font-mono font-medium">₹48,500</dd>
              </div>
              <div>
                <dt className="text-text-secondary">Assigned Station</dt>
                <dd className="mt-1">Panaji Cyber Crime Police Station</dd>
              </div>
            </dl>
            <ol id="case-timeline" className="mt-3 list-decimal space-y-1 border-t border-border-default pb-1 pl-4 pt-3 text-sm">
              {timeline.map(({ stage, status, detail }) => (
                <li key={stage}>
                  <div className="flex flex-wrap justify-between gap-x-2">
                    <span>{stage}</span><span className="font-mono text-xs leading-5 text-text-secondary">{status}</span>
                  </div>
                  {expanded && <p className="mb-2 text-xs leading-relaxed text-text-secondary">{detail}</p>}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 flex justify-end border-t border-border-default pt-5">
            <PortalButton onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-controls="case-timeline">
              {expanded ? 'Hide Timeline Details' : 'View Case Timeline'}
              <ChevronDown size={15} className={expanded ? 'rotate-180' : ''} aria-hidden="true" />
            </PortalButton>
          </div>
        </section>
      </div>
      <LandingSections />
    </main>
  )
}
