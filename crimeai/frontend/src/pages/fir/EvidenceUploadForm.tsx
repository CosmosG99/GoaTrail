import { AlertTriangle, CheckCircle2, CloudUpload, FileUp, Loader2, MessageSquare } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { LocalFilePreview } from '@/components/fir/DocumentPreview'
import PortalButton from '@/components/glass/PortalButton'
import { firApi, getErrorMessage, type EvidenceVerification, type WhatsAppDelivery } from '@/services'
import { cn } from '@/utils'

const fileTypes = /\.(pdf|png|jpe?g|webp|tiff?|txt)$/i
const acceptedFiles = '.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.txt'
const categories = ['UPI Transaction Receipt', 'Screenshot', 'Bank statement', 'Other proof']

export default function EvidenceUploadForm({ onUploaded }: { onUploaded: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [category, setCategory] = useState(categories[0])
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState('')
  const [receipt, setReceipt] = useState<WhatsAppDelivery | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [verification, setVerification] = useState<EvidenceVerification | null>(null)
  const [verifyError, setVerifyError] = useState('')
  const banks = useQuery({ queryKey: ['evidence-banks'], queryFn: firApi.evidenceBanks })

  useEffect(() => {
    if (!file) {
      setVerification(null)
      setVerifyError('')
      setVerifying(false)
      return
    }
    let active = true
    setVerifying(true)
    setVerifyError('')
    void firApi
      .verifyEvidence(file, category)
      .then((res) => {
        if (!active) return
        setVerification(res)
      })
      .catch((err) => {
        if (!active) return
        setVerification(null)
        setVerifyError(getErrorMessage(err))
      })
      .finally(() => {
        if (active) setVerifying(false)
      })
    return () => {
      active = false
    }
  }, [file, category])

  const upload = useMutation({
    mutationFn: firApi.uploadEvidence,
    onSuccess: (res) => {
      form.current?.reset()
      setCategory(categories[0])
      setFile(null)
      setVerification(null)
      setReceipt(
        res.whatsapp ?? {
          sent: false,
          status: 'logged',
          to: null,
          sid: null,
          detail: 'Evidence logged.',
        },
      )
      if (res.whatsapp?.sent) {
        toast.success(`WhatsApp confirmation sent to ${res.whatsapp.to}`)
      } else {
        toast.success('Evidence sealed and submitted.')
      }
      onUploaded()
    },
  })

  function selectFile(files: FileList | null) {
    if (!files?.length || upload.isPending) return
    upload.reset()
    setReceipt(null)
    setFile(null)
    if (files.length !== 1) {
      setFileError('Choose one file at a time.')
      return
    }
    const selected = files[0]
    if (!selected.size || !fileTypes.test(selected.name)) {
      setFileError('Choose a non-empty PDF, PNG, JPG, WebP, TIFF or TXT file.')
      return
    }
    setFile(selected)
    setFileError('')
  }

  function dropFile(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    selectFile(event.dataTransfer.files)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (upload.isPending || banks.isLoading || banks.isError) return
    if (!file) {
      setFileError('Select a file to upload.')
      fileInput.current?.focus()
      return
    }
    const data = new FormData(event.currentTarget)
    data.set('category', category)
    data.set('file', file)
    if (!data.get('bank_id')) data.delete('bank_id')
    if (!String(data.get('victim_phone') || '').trim()) data.delete('victim_phone')
    setReceipt(null)
    upload.mutate(data)
  }

  return (
    <section aria-labelledby="upload-title" className="glass-panel rounded-2xl border p-5 sm:p-7">
      <header className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="upload-title" className="text-2xl font-bold tracking-tight">Upload Supporting Evidence</h2>
          <FileUp size={23} className="mt-0.5 shrink-0" aria-hidden="true" />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary sm:text-base">
          Files are hashed with SHA-256 upon upload to preserve evidence integrity.
        </p>
      </header>
      <form ref={form} onSubmit={submit}>
        <fieldset className="min-w-0 space-y-5" disabled={upload.isPending}>
          <label className="block text-sm font-semibold">
            Evidence Category
            <select
              className="auth-select mt-1.5 min-h-12"
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>

          <div>
            <input ref={fileInput} id="evidence-file" type="file" accept={acceptedFiles} className="peer sr-only"
              aria-describedby={fileError ? 'evidence-formats evidence-file-error' : 'evidence-formats'}
              aria-invalid={!!fileError}
              onChange={(event) => {
                selectFile(event.currentTarget.files)
                event.currentTarget.value = ''
              }} />
            <label htmlFor="evidence-file"
              className={cn('glass-dropzone flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center peer-focus-visible:ring-2 peer-focus-visible:ring-border-strong', dragging && 'glass-dropzone-active')}
              onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
              onDragLeave={(event) => {
                const target = event.relatedTarget
                if (!(target instanceof Node) || !event.currentTarget.contains(target)) setDragging(false)
              }}
              onDrop={dropFile}>
              <CloudUpload size={26} aria-hidden="true" />
              <span className="max-w-full break-all text-sm font-semibold sm:text-base">{file?.name ?? 'Select file or drop evidence here'}</span>
              <span id="evidence-formats" className="text-sm text-text-secondary">
                {file ? 'Click or drop another file to replace it' : 'PDF, PNG, JPG, WebP, TIFF or TXT'}
              </span>
            </label>
            {fileError && <p id="evidence-file-error" role="alert" className="mt-2 text-sm font-medium">{fileError}</p>}
          </div>

          {file && (
            <div className="space-y-3">
              <LocalFilePreview file={file} />

              <div
                role="status"
                className={cn(
                  'rounded-xl border p-3 text-xs space-y-1.5',
                  verifying
                    ? 'border-border-default bg-bg-elevated'
                    : verification?.matches_category
                      ? 'border-border-strong bg-bg-elevated'
                      : 'border-severity-high/60 bg-severity-high/10',
                )}
              >
                {verifying ? (
                  <p className="flex items-center gap-2 font-medium text-text-primary">
                    <Loader2 size={14} className="animate-spin" />
                    Verifying document contents against &ldquo;{category}&rdquo;…
                  </p>
                ) : verifyError ? (
                  <p className="text-severity-high font-medium">Verification failed: {verifyError}</p>
                ) : verification ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                        {verification.matches_category ? (
                          <CheckCircle2 size={14} aria-hidden="true" />
                        ) : (
                          <AlertTriangle size={14} className="text-severity-high" aria-hidden="true" />
                        )}
                        {verification.matches_category
                          ? `Verified match: ${verification.detected_category}`
                          : `Rejected: Does not match "${category}"`}
                      </span>
                      <span className="font-mono text-2xs uppercase text-text-muted">
                        {verification.verified_by} · {Math.round(verification.confidence * 100)}%
                      </span>
                    </div>
                    <p className="text-text-secondary">{verification.summary}</p>
                    {!verification.matches_category && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <p className="text-severity-high font-medium">{verification.reason}</p>
                        {verification.is_valid_cyber_evidence &&
                          categories.includes(verification.detected_category) &&
                          verification.detected_category !== category && (
                            <button
                              type="button"
                              onClick={() => setCategory(verification.detected_category)}
                              className="btn-secondary px-2.5 py-1 text-2xs"
                            >
                              Switch to {verification.detected_category}
                            </button>
                          )}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          )}

          <label className="block text-sm font-semibold">
            Evidence Note <span className="font-normal text-text-muted">(optional)</span>
            <input className="auth-input mt-1.5 min-h-12" name="note" maxLength={500}
              placeholder="e.g. Screenshot of second UPI collect prompt at 09:12 IST" />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Bank Profile
              <select className="auth-select mt-1.5" name="bank_id" required={Boolean(banks.data?.length)}>
                <option value="">{banks.isLoading ? 'Loading bank profiles…' : banks.data?.length ? 'Select a bank profile' : 'Police review only'}</option>
                {banks.data?.map((bank) => <option key={bank.id} value={bank.id}>{bank.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Complaint or FIR reference <span className="font-normal text-text-muted">(optional)</span>
              <input className="auth-input mt-1.5" name="reference" maxLength={120} />
            </label>
          </div>
          <label className="block text-sm font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare size={14} aria-hidden="true" />
              WhatsApp Number for Instant Updates <span className="font-normal text-text-muted">(Twilio)</span>
            </span>
            <input
              className="auth-input mt-1.5"
              type="tel"
              name="victim_phone"
              maxLength={32}
              placeholder="e.g. +91 98765 43210"
            />
            <span className="mt-1 block text-xs font-normal text-text-muted">
              We immediately ping this WhatsApp number on upload and notify you automatically when the bank freezes the funds.
            </span>
          </label>
          {banks.isError && <p role="alert" className="text-sm">
            Could not load bank profiles. <button type="button" className="underline underline-offset-4" onClick={() => void banks.refetch()}>Retry</button>
          </p>}
          <PortalButton
            type="submit"
            solid
            className="min-h-12 w-full"
            disabled={
              upload.isPending ||
              banks.isLoading ||
              banks.isError ||
              verifying ||
              Boolean(verification && !verification.matches_category)
            }
          >
            {upload.isPending
              ? 'Uploading…'
              : verifying
                ? 'Verifying document…'
                : verification && !verification.matches_category
                  ? 'Fix document / category mismatch to upload'
                  : 'Upload & Seal Evidence'}
          </PortalButton>
          {upload.error && <p role="alert" className="text-sm font-medium">{getErrorMessage(upload.error)}</p>}
          {receipt && (
            <div role="status" className="rounded-xl border border-border-default bg-bg-elevated p-3 text-sm space-y-1">
              <p className="font-medium">Evidence sealed and submitted. Token count will appear after OCR.</p>
              <p className="text-xs text-text-secondary">
                {receipt.sent
                  ? `WhatsApp ping sent to ${receipt.to} (${receipt.sid}).`
                  : `WhatsApp status (${receipt.status}): ${receipt.detail}`}
              </p>
            </div>
          )}
        </fieldset>
      </form>
    </section>
  )
}
