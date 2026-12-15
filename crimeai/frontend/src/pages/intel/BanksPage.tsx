import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Clock, Eye, Lock, MessageSquare, ShieldAlert, Sparkles, CheckCircle2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { BlobPreviewModal } from '@/components/fir/DocumentPreview'
import { firApi } from '@/services'
import { api, getErrorMessage } from '@/services/api'

type Report = {
  id: string
  reference: string
  amount: number | null
  band: string
  priority: 'High' | 'Medium' | 'Routine'
  reasons: string[]
  frozen?: boolean
  frozen_at?: string | null
  frozen_amount?: number | null
  victim_phone?: string | null
  twilio_status?: string | null
}
type BankSummary = { bank: string; reports: Report[]; total_reported: number }

type BankEvidenceItem = {
  id: string
  filename: string
  category: string
  reference: string | null
  note: string | null
  victim_phone: string | null
  freeze_status: string
  frozen_amount: number | null
  frozen_at: string | null
  ai_summary?: string | null
  ai_confidence?: number | null
  created_at: string
  bank_name: string
}

type FreezeDraft = {
  crime_id?: string
  evidence_id?: string
  bank: string
  reference: string
  amount: string
  victim_phone: string
  note: string
}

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
  const qc = useQueryClient()
  const [band, setBand] = useState('')
  const [selectedPlan, setSelectedPlan] = useState<ScamRecommendation | null>(null)
  const [activeScope, setActiveScope] = useState<string | null>(null)
  const [freezeDraft, setFreezeDraft] = useState<FreezeDraft | null>(null)
  const [previewDoc, setPreviewDoc] = useState<{
    id: string
    title: string
    blob: Blob | null
    loading: boolean
    error: string
  } | null>(null)

  async function openEvidencePreview(id: string, title: string) {
    setPreviewDoc({ id, title, blob: null, loading: true, error: '' })
    try {
      const blob = await firApi.evidenceDocument(id, true)
      setPreviewDoc({ id, title, blob, loading: false, error: '' })
    } catch (err) {
      setPreviewDoc({ id, title, blob: null, loading: false, error: getErrorMessage(err) })
    }
  }

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['bank-summaries'],
    queryFn: () => api.get<BankSummary[]>('/graph/banks').then(({ data }) => data),
    refetchInterval: 60_000,
  })

  const statusQuery = useQuery({
    queryKey: ['bank-recommend-status'],
    queryFn: () => api.get<{ enabled: boolean; provider: string | null }>('/graph/banks/recommendation-status').then(({ data }) => data),
  })

  const twilioStatusQuery = useQuery({
    queryKey: ['bank-twilio-status'],
    queryFn: () =>
      api.get<{ enabled: boolean; whatsapp_from: string | null; has_default_recipient: boolean }>('/graph/banks/twilio-status').then(({ data }) => data),
  })

  const evidenceQueueQuery = useQuery({
    queryKey: ['bank-evidence-queue'],
    queryFn: () => api.get<BankEvidenceItem[]>('/graph/banks/evidence-queue').then(({ data }) => data),
    refetchInterval: 30_000,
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

  const freezeMutation = useMutation({
    mutationFn: (draft: FreezeDraft) =>
      api
        .post<{
          status: string
          bank: string
          reference: string
          frozen_amount: number | null
          whatsapp: { sent: boolean; status: string; to: string | null; sid: string | null; detail: string }
        }>('/graph/banks/freeze', {
          crime_id: draft.crime_id,
          evidence_id: draft.evidence_id,
          bank: draft.bank,
          reference: draft.reference,
          amount: draft.amount.trim() ? Number(draft.amount) : null,
          victim_phone: draft.victim_phone.trim() || null,
          note: draft.note.trim() || null,
        })
        .then(({ data }) => data),
    onSuccess: (res) => {
      setFreezeDraft(null)
      void qc.invalidateQueries({ queryKey: ['bank-summaries'] })
      void qc.invalidateQueries({ queryKey: ['bank-evidence-queue'] })
      void qc.invalidateQueries({ queryKey: ['victim-evidence'] })
      if (res.whatsapp?.sent) {
        toast.success(`Funds frozen for ${res.reference}. WhatsApp alert sent to ${res.whatsapp.to}`)
      } else {
        toast.success(`Funds frozen for ${res.reference}. (${res.whatsapp?.detail ?? 'WhatsApp skipped'})`)
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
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

      {twilioStatusQuery.data && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-default bg-bg-secondary px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 text-text-secondary">
            <MessageSquare size={14} className="text-text-primary" />
            {twilioStatusQuery.data.enabled
              ? `Twilio WhatsApp active (${twilioStatusQuery.data.whatsapp_from}) — Victims receive automatic alerts when funds are frozen.`
              : 'Twilio WhatsApp ready: add TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in crimeai/backend/.env to send live WhatsApp freeze alerts.'}
          </span>
          <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">
            {twilioStatusQuery.data.enabled ? 'TWILIO LIVE' : 'TWILIO PENDING ENV'}
          </span>
        </div>
      )}

      {evidenceQueueQuery.data && evidenceQueueQuery.data.length > 0 && (
        <section className="card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Victim Uploaded Documents — Transaction Freeze Queue</h2>
              <p className="text-xs text-text-secondary">
                Documents shared by victims trigger an instant WhatsApp receipt. Freezing the transaction automatically notifies the victim via Twilio.
              </p>
            </div>
            <span className="rounded-full border border-border-default px-2.5 py-0.5 text-2xs font-mono text-text-muted">
              {evidenceQueueQuery.data.length} submission{evidenceQueueQuery.data.length === 1 ? '' : 's'}
            </span>
          </div>
          <ul className="divide-y divide-border-subtle">
            {evidenceQueueQuery.data.map((ev) => {
              const isFrozen = ev.freeze_status === 'frozen'
              return (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-semibold text-text-primary">
                      {ev.filename} · <span className="text-text-secondary">{ev.category}</span>
                      {ev.reference ? ` · Ref ${ev.reference}` : ''}
                    </p>
                    <p className="text-text-muted">
                      {ev.bank_name}
                      {ev.victim_phone ? ` · WhatsApp: ${ev.victim_phone}` : ' · No victim WhatsApp saved (uses TWILIO_DEFAULT_WHATSAPP_TO if set)'}
                    </p>
                    {ev.ai_summary && <p className="text-text-secondary">AI Check: {ev.ai_summary}</p>}
                    {ev.note && <p className="text-text-secondary">{ev.note}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openEvidencePreview(ev.id, ev.filename)}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <Eye size={12} /> Preview
                    </button>
                    {isFrozen ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-text-primary px-2.5 py-1 text-2xs font-semibold text-text-inverse">
                        <Lock size={11} />
                        Frozen{ev.frozen_amount != null ? ` · ${rupees.format(ev.frozen_amount)}` : ''}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setFreezeDraft({
                            evidence_id: ev.id,
                            bank: ev.bank_name,
                            reference: ev.reference || ev.filename,
                            amount: '',
                            victim_phone: ev.victim_phone || '',
                            note: '',
                          })
                        }
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Lock size={12} /> Freeze Money
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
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
                      <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2 first:border-0 first:pt-0">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs"><strong>{report.reference}</strong> · {report.amount == null ? 'Amount unavailable' : rupees.format(report.amount)} · {report.band}</p>
                          <p className="text-xs"><span className={priorityColor[report.priority]}>{report.priority} priority</span> · {report.reasons.join(' · ')}</p>
                        </div>
                        {report.frozen ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-text-primary px-2.5 py-0.5 text-2xs font-semibold text-text-inverse">
                            <Lock size={10} /> Frozen
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setFreezeDraft({
                                crime_id: report.id,
                                bank,
                                reference: report.reference,
                                amount: report.amount != null ? String(report.amount) : '',
                                victim_phone: report.victim_phone ?? '',
                                note: '',
                              })
                            }
                            className="btn-primary px-2.5 py-1 text-2xs"
                          >
                            <Lock size={11} /> Freeze Money
                          </button>
                        )}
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
                      <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2 first:border-0 first:pt-0">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs"><strong>{report.reference}</strong> · {report.amount == null ? 'Amount unavailable' : rupees.format(report.amount)} · {report.band}</p>
                          <p className="text-xs"><span className={priorityColor[report.priority]}>{report.priority} priority</span> · {report.reasons.join(' · ')}</p>
                        </div>
                        {report.frozen ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-text-primary px-2.5 py-0.5 text-2xs font-semibold text-text-inverse">
                            <Lock size={10} /> Frozen
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setFreezeDraft({
                                crime_id: report.id,
                                bank,
                                reference: report.reference,
                                amount: report.amount != null ? String(report.amount) : '',
                                victim_phone: report.victim_phone ?? '',
                                note: '',
                              })
                            }
                            className="btn-secondary px-2.5 py-1 text-2xs"
                          >
                            <Lock size={11} /> Freeze Money
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )
      })}

      {freezeDraft && (
        <div className="fixed inset-0 z-[950] grid place-items-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-border-strong p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                  <Lock size={15} /> Confirm Bank Fund Freeze &amp; Victim Alert
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  Freezes <span className="font-mono font-semibold text-text-primary">{freezeDraft.reference}</span> at{' '}
                  <span className="font-semibold text-text-primary">{freezeDraft.bank}</span> and automatically pings the victim on WhatsApp via Twilio.
                </p>
              </div>
              <button type="button" onClick={() => setFreezeDraft(null)} className="btn-ghost p-1" aria-label="Close freeze dialog">
                <X size={16} />
              </button>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                freezeMutation.mutate(freezeDraft)
              }}
            >
              <label className="block text-xs font-medium text-text-secondary">
                Victim WhatsApp Number
                <input
                  type="tel"
                  className="input mt-1"
                  placeholder="e.g. +91 98765 43210 (blank uses TWILIO_DEFAULT_WHATSAPP_TO)"
                  value={freezeDraft.victim_phone}
                  onChange={(e) => setFreezeDraft({ ...freezeDraft, victim_phone: e.target.value })}
                />
              </label>

              <label className="block text-xs font-medium text-text-secondary">
                Amount Frozen (₹)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="input mt-1"
                  placeholder="e.g. 650000"
                  value={freezeDraft.amount}
                  onChange={(e) => setFreezeDraft({ ...freezeDraft, amount: e.target.value })}
                />
              </label>

              <label className="block text-xs font-medium text-text-secondary">
                Lien / Hold Reference Note (optional)
                <input
                  type="text"
                  maxLength={500}
                  className="input mt-1"
                  placeholder="e.g. NCRP Lien #1930-GA-4421 placed"
                  value={freezeDraft.note}
                  onChange={(e) => setFreezeDraft({ ...freezeDraft, note: e.target.value })}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFreezeDraft(null)} className="btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={freezeMutation.isPending} className="btn-primary text-xs">
                  <Lock size={13} />
                  {freezeMutation.isPending ? 'Freezing & Messaging…' : 'Freeze Money & Send WhatsApp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BlobPreviewModal
        open={Boolean(previewDoc)}
        title={previewDoc?.title ?? ''}
        blob={previewDoc?.blob ?? null}
        loading={previewDoc?.loading}
        error={previewDoc?.error}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  )
}
