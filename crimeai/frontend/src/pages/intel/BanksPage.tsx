import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'

type Report = {
  id: string
  reference: string
  amount: number | null
  band: string
  priority: 'High' | 'Medium' | 'Routine'
  reasons: string[]
}
type BankSummary = { bank: string; reports: Report[]; total_reported: number }

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const bands = ['Above ₹5 lakh', 'Exactly ₹5 lakh', 'Below ₹5 lakh', 'Unknown']
const priorityColor = { High: 'text-severity-high', Medium: 'text-severity-medium', Routine: 'text-text-secondary' }

export default function BanksPage() {
  const [band, setBand] = useState('')
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['bank-summaries'],
    queryFn: () => api.get<BankSummary[]>('/graph/banks').then(({ data }) => data),
    refetchInterval: 60_000,
  })
  return <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
    <p className="text-sm text-text-secondary">Bank names indicate known UPI routing partners. Amounts are estimates from complaint text. The same report can appear under multiple banks.</p>
    <label className="block text-sm font-medium">Loss band <select className="input mt-1 block max-w-xs" value={band} onChange={(event) => setBand(event.target.value)}>
      <option value="">All loss bands</option>{bands.map((label) => <option key={label}>{label}</option>)}
    </select></label>
    {isLoading && <p>Loading bank summaries…</p>}
    {isError && <p role="alert">Could not load bank summaries. <button onClick={() => void refetch()}>Retry</button></p>}
    {data?.length === 0 && <p>No case reports with bank or UPI links yet.</p>}
    {!!data?.length && band && !data.some(({ reports }) => reports.some((report) => report.band === band)) && <p>No reports in this loss band.</p>}
    {data?.map(({ bank, reports, total_reported }) => {
      const visible = band ? reports.filter((report) => report.band === band) : reports
      if (!visible.length) return null
      return <section key={bank} className="card space-y-4 p-4">
        <h2 className="text-lg font-semibold">{bank}</h2>
        <p>{reports.length} linked reports · {rupees.format(total_reported)} in known reported amounts · {reports.filter((report) => report.priority === 'High').length} high priority</p>
        <p className="text-sm text-text-secondary">Combined reported amount: {reports.every((report) => report.amount == null) ? 'Unknown' : total_reported > 500_000 ? 'Above ₹5 lakh' : total_reported === 500_000 ? 'Exactly ₹5 lakh' : 'Below ₹5 lakh'}</p>
        <figure aria-label={`Loss band chart for ${bank}`} className="space-y-1">
          {bands.map((label) => {
            const count = reports.filter((report) => report.band === label).length
            return <div key={label} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-xs">
              <span>{label}</span><meter className="w-full" min={0} max={reports.length} value={count} aria-label={label} /><span>{count}</span>
            </div>
          })}
        </figure>
        <details>
          <summary className="cursor-pointer">Review {visible.length} reports and priority reasons</summary>
          <ul className="mt-2 space-y-2">{visible.map((report) => <li key={report.id} className="border-t border-border-subtle py-2">
            <p><strong>{report.reference}</strong> · {report.amount == null ? 'Amount unavailable' : rupees.format(report.amount)} · {report.band}</p>
            <p className="text-sm"><span className={priorityColor[report.priority]}>{report.priority} priority</span> · {report.reasons.join(' · ')}</p>
          </li>)}</ul>
        </details>
      </section>
    })}
  </div>
}
