import {
  BadgeCheck, Banknote, Brain, FilePenLine, FolderOpen, History, Landmark,
  ListChecks, LockKeyhole, Network, ShieldCheck, UserRound, Users, Workflow,
} from 'lucide-react'
import { useLocation } from 'react-router-dom'
import PortalButton from '@/components/glass/PortalButton'
import JellyNavigation from '@/components/layout/JellyNavigation'

const stages = [
  { icon: FilePenLine, title: 'Victim Intake', text: 'Victims submit cyber fraud complaints, transaction information and supporting evidence.' },
  { icon: Network, title: 'Investigator Triage', text: 'Investigators review complaints and use common identifiers to connect potentially related fraud incidents.' },
  { icon: Landmark, title: 'Bank Fund Freeze', text: 'Investigators can prepare freeze requests for review and coordinate transaction checks with the relevant bank.' },
  { icon: ShieldCheck, title: 'Court-Ready Recovery', text: 'Evidence, case records and recovery updates can support authorized investigations and subsequent legal proceedings.' },
]

const portals = [
  { id: 'victim', icon: UserRound, title: 'Victim', action: 'Open Victim Portal', to: '/evidence', text: 'Upload supporting evidence, choose the bank to share it with and review the status of your uploads.' },
  { id: 'investigator', icon: ShieldCheck, title: 'Investigator', action: 'Open Investigator Workspace', to: '/dashboard', text: 'Review FIRs and alerts, explore linked incidents and prepare evidence for follow-up.' },
  { id: 'bank', icon: Landmark, title: 'Bank', action: 'Open Bank Workspace', to: '/banks', text: 'Review reports linked to your bank, see reported amounts and prioritize cases for follow-up.' },
  { id: 'admin', icon: Users, title: 'Admin', action: 'Open Admin Panel', to: '/admin', text: 'Review access requests and manage portal users and permissions.' },
]

const capabilities = [
  { icon: Network, title: 'Fraud Network Intelligence', text: 'Find potentially connected complaints through shared UPI IDs, phone numbers and bank account details.' },
  { icon: FolderOpen, title: 'Centralized Case Management', text: 'Review complaints, linked reports and case history in one workspace.' },
  { icon: LockKeyhole, title: 'Digital Evidence Vault', text: 'Upload supporting files, record evidence notes and generate a SHA-256 hash for each upload.' },
  { icon: Landmark, title: 'Bank Coordination', text: 'Route evidence to the relevant bank and prepare draft requests for authorized follow-up.' },
  { icon: Brain, title: 'AI-Assisted Investigation', text: 'Summarize FIRs and surface identifiers and potentially related cases for investigator review.' },
  { icon: Banknote, title: 'Recovery Tracking', text: 'Review reported losses by bank and see how bank coordination and recovery progress appear in a sample case timeline.' },
]

const safeguards = [
  { icon: Users, title: 'Role-Based Access', text: 'Your assigned role controls which tools and records you can access.' },
  { icon: BadgeCheck, title: 'Evidence Integrity', text: 'GoaTrail records a SHA-256 hash when evidence is uploaded.' },
  { icon: ShieldCheck, title: 'Secure Information Handling', text: 'Access controls restrict sensitive case records and supporting files.' },
  { icon: History, title: 'Audit History', text: 'Actions such as evidence searches and document access are recorded for accountability.' },
]

const footerLinks = [
  { to: '/#how-it-works', label: 'How it works', icon: Workflow },
  { to: '/#portals', label: 'Portals', icon: Users },
  { to: '/#capabilities', label: 'Capabilities', icon: ListChecks },
  { to: '/#security', label: 'Security & privacy', icon: LockKeyhole },
]

const sectionClass = 'landing-anchor border-t border-border-subtle py-14 sm:py-20 lg:py-24'
const cardClass = 'glass-panel flex h-full flex-col rounded-2xl border p-5 sm:p-7'

function SectionHeading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-8 sm:mb-12">
      <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">{title}</h2>
      <p className="mt-3 max-w-3xl text-base leading-relaxed text-text-secondary sm:text-lg">{text}</p>
    </div>
  )
}

export default function LandingSections() {
  const { hash } = useLocation()
  return (
    <>
      <div className="mx-auto w-full max-w-[100rem] px-4 sm:px-8">
        <section id="how-it-works" tabIndex={-1} className={sectionClass}>
          <SectionHeading title="How coordinated response works"
            text="Complaint intake, investigator review, bank coordination and evidence preservation in one workflow." />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {stages.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className={cardClass}>
                <div className="mb-5 flex items-center justify-between gap-2">
                  <Icon size={25} aria-hidden="true" />
                  <span className="font-mono text-xs text-text-secondary">Stage {index + 1}</span>
                </div>
                <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-3 leading-relaxed text-text-secondary">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="portals" tabIndex={-1} className={sectionClass}>
          <SectionHeading title="Portals" text="Find the tools for your role in the cyber fraud response." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {portals.map(({ id, icon: Icon, title, action, to, text }) => (
              <article key={id} id={id} tabIndex={-1} className={`landing-anchor role-portal ${cardClass}`}>
                <Icon size={25} aria-hidden="true" />
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mb-5 mt-3 flex-1 leading-relaxed text-text-secondary">{text}</p>
                <PortalButton to={to} size="sm" className="self-start">{action}</PortalButton>
              </article>
            ))}
          </div>
        </section>

        <section id="capabilities" tabIndex={-1} className={sectionClass}>
          <SectionHeading title="Platform capabilities"
            text="Tools for coordinated cybercrime investigation, bank response and evidence handling." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {capabilities.map(({ icon: Icon, title, text }) => (
              <article key={title} className={cardClass}>
                <Icon size={25} aria-hidden="true" />
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-3 leading-relaxed text-text-secondary">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="security" tabIndex={-1} className={sectionClass}>
          <SectionHeading title="Security and privacy" text="Role-based access, evidence integrity checks and audit records." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {safeguards.map(({ icon: Icon, title, text }) => (
              <article key={title} className={cardClass}>
                <Icon size={25} aria-hidden="true" />
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-3 leading-relaxed text-text-secondary">{text}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
      <footer className="glass-chrome border-t">
        <div className="mx-auto flex min-h-16 max-w-[100rem] items-center justify-between gap-3 px-4 sm:px-8">
          <span className="shrink-0 font-semibold">GoaTrail</span>
          <nav aria-label="Landing page sections" className="min-w-0">
            <JellyNavigation links={footerLinks} current={`/${hash}`} />
          </nav>
        </div>
      </footer>
    </>
  )
}
