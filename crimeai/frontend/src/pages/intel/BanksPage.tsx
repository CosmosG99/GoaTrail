import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock, ShieldAlert, Sparkles, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { api, getErrorMessage } from '@/services/api'

type Report = {
  id: string
  reference: string
  amount: number | null
  band: string
  priority: 'High' | 'Medium' | 'Routine'
  reasons: string[]
}
type BankSummary = { bank: string; reports: Report[]; total_reported: number }

type TierPlan = {
  urgency: string
  sla: string
  summary: string
  actions: string[]
}

type ScamRecommendation = {
  scope: string
  provider: string
  model: string
  generated_at: string
  counts: { at_or_above_5_lakh: number; below_5_lakh: number; unknown_amount: number }
  headline: string
  above_5l: TierPlan
  below_5l: TierPlan
  immediate_triggers: string[]
  case_actions: { reference: string; tier: string; when_to_act: string; recommended_action: string }[]
}

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const bands = ['Above ₹5 lakh', 'Exactly ₹5 lakh', 'Below ₹5 lakh', 'Unknown']
const priorityColor = { High: 'text-severity-high', Medium: 'text-severity-medium', Routine: 'text-text-secondary' }
const isFiveLakhOrMore = (r: Report) => r.band === 'Above ₹5 lakh' || r.band === 'Exactly ₹5 lakh'

export default function BanksPage() {
  const [band, setBand] = useState('')
  const [selectedPlan, setSelectedPlan] = useState<ScamRecommendation | null>(null)
  const [activeScope, setActiveScope] = useState<string | null>(null)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['bank-summaries'],
    queryFn: () => api.get<BankSummary[]>('/graph/banks').then(({ data }) => data),
    refetchInterval: 60_000,
  })

  const statusQuery = useQuery({
    queryKey: ['bank-recommend-status'],
    queryFn: () => api.get<{ enabled: boolean; provider: string | null }>('/graph/banks/recommendation-status').then(({ data }) => data),
  })

  const recommendMutation = useMutation({
    mutationFn: (bank?: string) =>
      api.post<ScamRecommendation>('/graph/banks/recommend', bank ? { bank } : {}).then(({ data }) => data),
    onMutate: (bank) => setActiveScope(bank ?? '__all__'),
    onSuccess: (plan) => {
      setSelectedPlan(plan)
      toast.success(`AI priority plan generated via ${plan.provider.toUpperCase()}`)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
    onSettled: () => setActiveScope(null),
  })

  const totals = useMemo(() => {
    const allReports = (data ?? []).flatMap((g) => g.reports)
    const above = allReports.filter(isFiveLakhOrMore)
    const below = allReports.filter((r) => r.band === 'Below ₹5 lakh')
    const unknown = allReports.filter((r) => r.band === 'Unknown')
    return {
      aboveCount: above.length,
      aboveSum: above.reduce((s, r) => s + (r.amount ?? 0), 0),
      belowCount: below.length,
      belowSum: below.reduce((s, r) => s + (r.amount ?? 0), 0),
      unknownCount: unknown.length,
    }
  }, [data])

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-text-primary">Goa Bank &amp; UPI Scam Prioritisation</h1>
          <p className="mt-0.5 text-sm text-text-secondary">
            Separates cyber-fraud reports at the ₹5,00,000 escalation threshold so officers act immediately on high-value trails.
          </p>
        </div>
        <button
          type="button"
          onClick={() => recommendMutation.mutate(undefined)}
          disabled={recommendMutation.isPending || !data?.length}
          className="btn-primary gap-1.5 text-xs"
        >
          <Sparkles size={14} />
          {activeScope === '__all__' && recommendMutation.isPending
            ? 'Analysing with AI…'
            : 'AI Priority Recommendation (All Banks)'}
        </button>
      </div>

      {/* Separated Priority Tiers: >= 5 Lakhs vs < 5 Lakhs */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <section className="card border-severity-high/40 bg-severity-high/5 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-severity-high">
              <ShieldAlert size={14} /> Priority Tier 1 · ≥ ₹5 Lakhs
            </span>
            <span className="rounded-full bg-severity-high/15 px-2 py-0.5 text-2xs font-semibold text-severity-high">
              Act Immediately (&lt; 15 min)
            </span>
          </div>
          <p className="text-xl font-bold tabular-nums text-text-primary">
            {totals.aboveCount} reports · {rupees.format(totals.aboveSum)}
          </p>
          <p className="text-xs text-text-secondary">
            Escalate immediately to NCRP 1930 Nodal Desk, issue Layer-1 bank lien/debit freeze, and notify Goa Cyber Cell SHO.
          </p>
        </section>

        <section className="card border-accent-blue/30 bg-accent-blue/5 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-blue">
              <Clock size={14} /> Priority Tier 2 · &lt; ₹5 Lakhs
            </span>
            <span className="rounded-full bg-accent-blue/15 px-2 py-0.5 text-2xs font-semibold text-accent-blue">
              Standard Triage (4–24 hrs)
            </span>
          </div>
          <p className="text-xl font-bold tabular-nums text-text-primary">
            {totals.belowCount} reports · {rupees.format(totals.belowSum)}
          </p>
          <p className="text-xs text-text-secondary">
            Batch-verify UPI mule clusters, log automated bank hold advisory, and promote to Tier 1 if linked cases cross ₹5L total ({totals.unknownCount} unknown-amount reports queued).
          </p>
        </section>
      </div>

      {/* AI Recommendation Output */}
      {statusQuery.data && !statusQuery.data.enabled && (
        <div className="rounded-lg border border-severity-medium/40 bg-severity-medium/10 p-3 text-xs text-text-secondary">
          Configure <code className="font-mono">GEMINI_API_KEY</code> or <code className="font-mono">GROQ_API_KEY</code> in <code className="font-mono">crimeai/backend/.env</code> to enable AI action recommendations.
        </div>
      )}

      {selectedPlan && (
        <section className="card border-accent-purple/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-purple">
                <Sparkles size={14} /> AI Action Recommendation · {selectedPlan.scope}
              </p>
              {selectedPlan.headline && (
                <p className="mt-1 text-sm font-medium text-text-primary">{selectedPlan.headline}</p>
              )}
            </div>
            <span className="rounded-full bg-bg-elevated px-2.5 py-1 font-mono text-2xs text-text-muted">
              {selectedPlan.provider} · {selectedPlan.model}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-severity-high/30 bg-bg-primary p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-severity-high">≥ ₹5 Lakh Action Plan</span>
                <span className="font-mono text-2xs text-text-muted">{selectedPlan.above_5l.sla}</span>
              </div>
              <p className="text-xs text-text-secondary">{selectedPlan.above_5l.summary}</p>
              <ul className="space-y-1 text-xs text-text-primary">
                {selectedPlan.above_5l.actions.map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <AlertTriangle size={12} className="mt-0.5 shrink-0 text-severity-high" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-accent-blue/30 bg-bg-primary p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-accent-blue">&lt; ₹5 Lakh Action Plan</span>
                <span className="font-mono text-2xs text-text-muted">{selectedPlan.below_5l.sla}</span>
              </div>
              <p className="text-xs text-text-secondary">{selectedPlan.below_5l.summary}</p>
              <ul className="space-y-1 text-xs text-text-primary">
                {selectedPlan.below_5l.actions.map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-accent-blue" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {selectedPlan.immediate_triggers.length > 0 && (
            <div>
              <p className="text-2xs font-semibold uppercase tracking-wider text-text-muted mb-1">When to trigger immediate action</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedPlan.immediate_triggers.map((t, i) => (
                  <span key={i} className="rounded-md bg-bg-elevated px-2.5 py-1 text-xs text-text-primary">{t}</span>
                ))}
              </div>
            </div>
          )}

          {selectedPlan.case_actions.length > 0 && (
            <div className="table-wrapper">
              <table className="table-base">
                <thead className="table-head">
                  <tr>
                    <th className="table-th">Case Ref</th>
                    <th className="table-th">Tier</th>
                    <th className="table-th">When to Act</th>
                    <th className="table-th">Recommended Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedPlan.case_actions.map((ca) => (
                    <tr key={ca.reference} className="table-row">
                      <td className="table-td font-mono text-xs">{ca.reference}</td>
                      <td className="table-td text-xs">{ca.tier}</td>
                      <td className="table-td text-xs font-medium text-severity-medium">{ca.when_to_act}</td>
                      <td className="table-td text-xs text-text-secondary">{ca.recommended_action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <label className="block text-sm font-medium">
        Loss band{' '}
        <select className="input mt-1 block max-w-xs" value={band} onChange={(event) => setBand(event.target.value)}>
          <option value="">All loss bands</option>
          {bands.map((label) => <option key={label}>{label}</option>)}
        </select>
      </label>

      {isLoading && <p>Loading bank summaries…</p>}
      {isError && <p role="alert">Could not load bank summaries. <button onClick={() => void refetch()}>Retry</button></p>}
      {data?.length === 0 && <p>No case reports with bank or UPI links yet.</p>}
      {!!data?.length && band && !data.some(({ reports }) => reports.some((report) => report.band === band)) && <p>No reports in this loss band.</p>}

      {data?.map(({ bank, reports, total_reported }) => {
        const visible = band ? reports.filter((report) => report.band === band) : reports
        if (!visible.length) return null
        const aboveVisible = visible.filter(isFiveLakhOrMore)
        const belowVisible = visible.filter((r) => !isFiveLakhOrMore(r))

        return (
          <section key={bank} className="card space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{bank}</h2>
                <p className="text-sm">
                  {reports.length} linked reports · {rupees.format(total_reported)} in known reported amounts ·{' '}
                  {reports.filter((report) => report.priority === 'High').length} high priority
                </p>
                <p className="text-xs text-text-secondary">
                  Combined reported amount:{' '}
                  {reports.every((report) => report.amount == null)
                    ? 'Unknown'
                    : total_reported > 500_000
                      ? 'Above ₹5 lakh'
                      : total_reported === 500_000
                        ? 'Exactly ₹5 lakh'
                        : 'Below ₹5 lakh'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => recommendMutation.mutate(bank)}
                disabled={recommendMutation.isPending}
                className="btn-secondary gap-1.5 text-xs"
              >
                <Sparkles size={13} />
                {activeScope === bank && recommendMutation.isPending ? 'Analysing…' : 'AI Action Plan'}
              </button>
            </div>

            <figure aria-label={`Loss band chart for ${bank}`} className="space-y-1">
              {bands.map((label) => {
                const count = reports.filter((report) => report.band === label).length
                return (
                  <div key={label} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-xs">
                    <span>{label}</span>
                    <meter className="w-full" min={0} max={reports.length} value={count} aria-label={label} />
                    <span>{count}</span>
                  </div>
                )
              })}
            </figure>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-severity-high/25 bg-bg-primary p-3">
                <p className="text-xs font-semibold text-severity-high mb-2">
                  ≥ ₹5 Lakh · Immediate Action ({aboveVisible.length})
                </p>
                {aboveVisible.length === 0 ? (
                  <p className="text-xs text-text-muted">No reports at or above ₹5 lakh.</p>
                ) : (
                  <ul className="space-y-2">
                    {aboveVisible.map((report) => (
                      <li key={report.id} className="border-t border-border-subtle pt-2 first:border-0 first:pt-0">
                        <p className="text-xs"><strong>{report.reference}</strong> · {report.amount == null ? 'Amount unavailable' : rupees.format(report.amount)} · {report.band}</p>
                        <p className="text-xs"><span className={priorityColor[report.priority]}>{report.priority} priority</span> · {report.reasons.join(' · ')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-lg border border-border-subtle bg-bg-primary p-3">
                <p className="text-xs font-semibold text-accent-blue mb-2">
                  &lt; ₹5 Lakh / Unspecified · Standard Triage ({belowVisible.length})
                </p>
                {belowVisible.length === 0 ? (
                  <p className="text-xs text-text-muted">No reports below ₹5 lakh.</p>
                ) : (
                  <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {belowVisible.map((report) => (
                      <li key={report.id} className="border-t border-border-subtle pt-2 first:border-0 first:pt-0">
                        <p className="text-xs"><strong>{report.reference}</strong> · {report.amount == null ? 'Amount unavailable' : rupees.format(report.amount)} · {report.band}</p>
                        <p className="text-xs"><span className={priorityColor[report.priority]}>{report.priority} priority</span> · {report.reasons.join(' · ')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
