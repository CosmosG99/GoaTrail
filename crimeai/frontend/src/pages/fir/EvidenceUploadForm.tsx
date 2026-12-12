import { CloudUpload, FileUp } from 'lucide-react'
import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import PortalButton from '@/components/glass/PortalButton'
import { firApi, getErrorMessage } from '@/services'
import { cn } from '@/utils'

const fileTypes = /\.(pdf|png|jpe?g|webp|tiff?|txt)$/i
const acceptedFiles = '.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.txt'
const categories = ['UPI Transaction Receipt', 'Screenshot', 'Bank statement', 'Other proof']

export default function EvidenceUploadForm({ onUploaded }: { onUploaded: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState('')
  const [receipt, setReceipt] = useState(false)
  const banks = useQuery({ queryKey: ['evidence-banks'], queryFn: firApi.evidenceBanks })
  const upload = useMutation({
    mutationFn: firApi.uploadEvidence,
    onSuccess: () => {
      form.current?.reset()
      setFile(null)
      setReceipt(true)
      onUploaded()
    },
  })

  function selectFile(files: FileList | null) {
    if (!files?.length || upload.isPending) return
    upload.reset()
    setReceipt(false)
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
    data.set('file', file)
    if (!data.get('bank_id')) data.delete('bank_id')
    setReceipt(false)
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
            <select className="auth-select mt-1.5 min-h-12" name="category">
              {categories.map((category) => <option key={category}>{category}</option>)}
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
          {banks.isError && <p role="alert" className="text-sm">
            Could not load bank profiles. <button type="button" className="underline underline-offset-4" onClick={() => void banks.refetch()}>Retry</button>
          </p>}
          <PortalButton type="submit" solid className="min-h-12 w-full" disabled={upload.isPending || banks.isLoading || banks.isError}>
            {upload.isPending ? 'Uploading…' : 'Upload & Seal Evidence'}
          </PortalButton>
          {upload.error && <p role="alert" className="text-sm font-medium">{getErrorMessage(upload.error)}</p>}
          {receipt && <p role="status" className="text-sm font-medium">Evidence sealed and submitted. Token count will appear after OCR.</p>}
        </fieldset>
      </form>
    </section>
  )
}
