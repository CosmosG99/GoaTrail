import { useEffect, useState } from 'react'
import { Download, Eye, FileText, X } from 'lucide-react'

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

interface LocalFilePreviewProps {
  file: File
}

/** Inline preview for a locally selected File before/during upload (image, PDF, or text). */
export function LocalFilePreview({ file }: LocalFilePreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [textPreview, setTextPreview] = useState<string | null>(null)

  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name)
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  const isText = file.type.startsWith('text/') || /\.txt$/i.test(file.name)

  useEffect(() => {
    setTextPreview(null)
    if (isImage || isPdf) {
      const url = URL.createObjectURL(file)
      setObjectUrl(url)
      return () => URL.revokeObjectURL(url)
    }
    setObjectUrl(null)
    if (isText) {
      let active = true
      void file.text().then((txt) => {
        if (active) setTextPreview(txt.slice(0, 3000))
      })
      return () => {
        active = false
      }
    }
  }, [file, isImage, isPdf, isText])

  return (
    <div className="rounded-xl border border-border-default bg-bg-secondary p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
          <Eye size={14} aria-hidden="true" /> Document Preview
        </span>
        <span className="font-mono text-2xs text-text-muted">
          {file.name} · {formatBytes(file.size)}
        </span>
      </div>

      {isImage && objectUrl && (
        <div className="overflow-hidden rounded-lg border border-border-subtle bg-black/40">
          <img src={objectUrl} alt={`Preview of ${file.name}`} className="max-h-64 w-full object-contain" />
        </div>
      )}

      {isPdf && objectUrl && (
        <iframe
          src={objectUrl}
          title={`PDF preview of ${file.name}`}
          className="h-72 w-full rounded-lg border border-border-subtle bg-white"
        />
      )}

      {isText && textPreview !== null && (
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border-subtle bg-bg-primary p-3 font-mono text-xs text-text-primary">
          {textPreview || '(Empty text file)'}
        </pre>
      )}

      {!isImage && !isPdf && !isText && (
        <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-primary p-3 text-xs text-text-secondary">
          <FileText size={16} />
          <span>Preview unavailable for {file.type || 'this file format'}, ready for server inspection.</span>
        </div>
      )}
    </div>
  )
}

interface BlobPreviewModalProps {
  open: boolean
  title: string
  blob: Blob | null
  loading?: boolean
  error?: string
  onClose: () => void
  onDownload?: () => void
}

/** Modal preview for an uploaded evidence blob fetched by an authorized bank/police reviewer. */
export function BlobPreviewModal({
  open,
  title,
  blob,
  loading,
  error,
  onClose,
  onDownload,
}: BlobPreviewModalProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [textContent, setTextContent] = useState<string | null>(null)

  const mime = blob?.type || ''
  const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(title)
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(title)
  const isText = mime.startsWith('text/') || /\.txt$/i.test(title)

  useEffect(() => {
    setTextContent(null)
    if (!open || !blob) {
      setUrl(null)
      return
    }
    if (isText) {
      setUrl(null)
      let active = true
      void blob.text().then((txt) => {
        if (active) setTextContent(txt)
      })
      return () => {
        active = false
      }
    }
    const nextUrl = URL.createObjectURL(blob)
    setUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [open, blob, isText])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[960] grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="glass-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border-strong">
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-text-primary">{title}</h2>
            {mime && <p className="font-mono text-2xs text-text-muted">{mime}</p>}
          </div>
          <div className="flex items-center gap-2">
            {onDownload && blob && (
              <button type="button" onClick={onDownload} className="btn-secondary px-2.5 py-1 text-xs">
                <Download size={13} /> Download
              </button>
            )}
            <button type="button" onClick={onClose} className="btn-ghost p-1" aria-label="Close preview">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {loading && <p className="text-sm text-text-secondary">Loading document preview…</p>}
          {error && <p role="alert" className="text-sm text-severity-high">{error}</p>}
          {!loading && !error && blob && (
            <>
              {isImage && url && (
                <img src={url} alt={title} className="mx-auto max-h-[70vh] w-auto rounded-lg object-contain" />
              )}
              {isPdf && url && (
                <iframe src={url} title={title} className="h-[70vh] w-full rounded-lg border border-border-subtle bg-white" />
              )}
              {isText && textContent !== null && (
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-border-subtle bg-bg-primary p-4 font-mono text-xs text-text-primary">
                  {textContent || '(Empty text document)'}
                </pre>
              )}
              {!isImage && !isPdf && !isText && (
                <div className="rounded-lg border border-border-subtle bg-bg-primary p-6 text-center text-sm text-text-secondary">
                  Inline preview is unavailable for this format ({mime || 'binary'}). Use Download to inspect it locally.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
