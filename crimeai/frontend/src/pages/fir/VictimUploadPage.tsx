import { useState } from 'react'
import { Eye } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BlobPreviewModal } from '@/components/fir/DocumentPreview'
import { firApi, getErrorMessage } from '@/services'
import { useAuthStore } from '@/store/auth'
import EvidenceUploadForm from './EvidenceUploadForm'

export default function VictimUploadPage() {
  const userId = useAuthStore((state) => state.user?.id)
  const officer = useAuthStore((state) => state.hasRole('police'))
  const staff = useAuthStore((state) => state.hasRole('analyst'))
  const key = ['victim-evidence', userId, staff, officer]
  const client = useQueryClient()
  const [downloadError, setDownloadError] = useState('')
  const [previewState, setPreviewState] = useState<{
    id: string
    title: string
    blob: Blob | null
    loading: boolean
    error: string
  } | null>(null)
  const uploads = useQuery({
    queryKey: key, queryFn: firApi.evidence,
    refetchInterval: (query) => query.state.data?.some((item) => item.ocr_status === 'pending') ? 5000 : false,
  })
  const search = useMutation({ mutationFn: firApi.searchEvidence })
  const ocrLabels: Record<string, string> = { pending: 'Awaiting OCR', indexed: 'Searchable', no_text: 'No readable text', failed: 'OCR could not complete' }
  async function download(id: string, filename: string) {
    setDownloadError('')
    try {
      const url = URL.createObjectURL(await firApi.evidenceDocument(id))
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setDownloadError(getErrorMessage(error))
    }
  }
  async function openPreview(id: string, title: string) {
    setPreviewState({ id, title, blob: null, loading: true, error: '' })
    try {
      const blob = await firApi.evidenceDocument(id, true)
      setPreviewState({ id, title, blob, loading: false, error: '' })
    } catch (error) {
      setPreviewState({ id, title, blob: null, loading: false, error: getErrorMessage(error) })
    }
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      {staff && <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Search evidence text</h2>
        <form className="flex items-end gap-2" onSubmit={(event) => {
          event.preventDefault()
          const query = String(new FormData(event.currentTarget).get('q')).trim()
          if (query.length >= 2 && !search.isPending) search.mutate(query)
        }}>
          <label className="flex-1">Keywords or transaction reference
            <input className="input mt-1 w-full" name="q" required minLength={2} maxLength={160} />
          </label>
          <button className="btn-primary" disabled={search.isPending}>{search.isPending ? 'Searching…' : 'Search'}</button>
        </form>
        {search.error && <p role="alert">{getErrorMessage(search.error)}</p>}
        {search.data?.length === 0 && <p>No matching passages found in indexed evidence.</p>}
        {search.data?.map((hit) => <article key={`${hit.id}-${hit.position}`} className="border-t border-border-subtle py-2">
          <button className="text-accent-blue hover:underline" onClick={() => void download(hit.id, hit.filename)}>{hit.filename}</button>
          <p className="text-xs text-text-muted">{hit.reference && `${hit.reference} · `}Passage {hit.position} · {hit.tokens} tokens</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{hit.content}</p>
        </article>)}
      </section>}
      {!staff && <EvidenceUploadForm onUploaded={() => { void client.invalidateQueries({ queryKey: key }) }} />}
      <section className="glass-panel space-y-2 rounded-2xl border p-5">
        <h2 className="font-semibold">{officer ? 'Victim evidence submissions' : staff ? 'Evidence shared with your bank' : 'My evidence uploads'}</h2>
        {uploads.isLoading && <p>Loading uploads…</p>}
        {uploads.isError && <p role="alert">Could not load evidence.</p>}
        {downloadError && <p role="alert">{downloadError}</p>}
        {uploads.data?.length === 0 && <p>No evidence uploads yet.</p>}
        <ul className="divide-y divide-border-subtle">{uploads.data?.map((item) => <li key={item.id} className="py-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {staff && item.filename ? <>
                <button className="text-accent-blue hover:underline" onClick={() => void download(item.id, item.filename!)}>{item.filename}</button>
                {' · '}{item.category}{item.reference && ` · ${item.reference}`}
                {' · '}{ocrLabels[item.ocr_status] ?? item.ocr_status}
              </> : item.indexed_tokens != null ? `${item.indexed_tokens} indexed tokens (including overlap)` : ocrLabels[item.ocr_status] ?? item.ocr_status}
            </div>
            <div className="flex items-center gap-2">
              {staff && item.filename && (
                <button
                  type="button"
                  onClick={() => void openPreview(item.id, item.filename!)}
                  className="btn-secondary px-2.5 py-1 text-2xs"
                >
                  <Eye size={12} /> Preview
                </button>
              )}
              {item.freeze_status === 'frozen' && (
                <span className="rounded-full border border-border-strong bg-text-primary px-2.5 py-0.5 text-2xs font-semibold text-text-inverse">
                  Funds Frozen{item.frozen_amount != null ? ` · ₹${item.frozen_amount.toLocaleString('en-IN')}` : ''}
                </span>
              )}
            </div>
          </div>
          {(item.bank_name || item.victim_phone || item.reference) && (
            <p className="mt-0.5 text-xs text-text-muted">
              {item.bank_name && `Bank: ${item.bank_name}`}
              {item.reference && ` · Ref: ${item.reference}`}
              {item.victim_phone && ` · WhatsApp: ${item.victim_phone}`}
            </p>
          )}
          {item.ai_summary && (
            <p className="mt-0.5 text-xs text-text-secondary">
              AI Check: {item.ai_summary}
            </p>
          )}
          {item.note && <p className="mt-1 whitespace-pre-wrap break-words text-text-secondary">{item.note}</p>}
        </li>)}</ul>
      </section>
      <BlobPreviewModal
        open={Boolean(previewState)}
        title={previewState?.title ?? ''}
        blob={previewState?.blob ?? null}
        loading={previewState?.loading}
        error={previewState?.error}
        onClose={() => setPreviewState(null)}
        onDownload={previewState ? () => void download(previewState.id, previewState.title) : undefined}
      />
    </div>
  )
}
