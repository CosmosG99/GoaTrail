import { api } from './api'
import type { MobileFileAsset } from './auth'
import type { FIRReport, GeminiBrief, LinkCheck } from '@/types'

function appendFile(form: FormData, field: string, asset: MobileFileAsset) {
  form.append(field, {
    uri: asset.uri,
    name: asset.name,
    type: asset.mimeType,
  } as unknown as Blob)
}

export const firApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<{ items: FIRReport[]; total: number }>('/fir/', { params }).then((r) => r.data),

  get: (id: string) =>
    api.get<FIRReport>(`/fir/${id}`).then((r) => r.data),

  submit: (payload: { fir_number: string; raw_text: string; crime_id?: string; incident_date?: string }) =>
    api.post<FIRReport>('/fir/', payload).then((r) => r.data),

  upload: (fir_number: string, file: MobileFileAsset, incident_date?: string) => {
    const form = new FormData()
    form.append('fir_number', fir_number)
    appendFile(form, 'file', file)
    if (incident_date) form.append('incident_date', incident_date)
    return api
      .post<FIRReport>('/fir/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data)
  },

  reprocess: (id: string) => api.post(`/fir/${id}/reprocess`).then((r) => r.data),

  extract: (text: string, incident_date?: string) =>
    api.post('/nlp/extract', { text, incident_date: incident_date || undefined }).then((r) => r.data),

  geminiStatus: () =>
    api.get<{ enabled: boolean; model: string | null }>('/nlp/gemini').then((r) => r.data),

  geminiBrief: (id: string, refresh = false) =>
    api.post<GeminiBrief>(`/fir/${id}/gemini-brief`, null, { params: refresh ? { refresh: true } : undefined }).then((r) => r.data),

  geminiPreview: (text: string, incident_date?: string) =>
    api.post<GeminiBrief>('/nlp/gemini-brief', { text, incident_date: incident_date || undefined }).then((r) => r.data),

  handwritingOcr: (file: MobileFileAsset) => {
    const form = new FormData()
    appendFile(form, 'file', file)
    return api
      .post<{ text: string; chars: number }>('/nlp/handwriting-ocr', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000,
      })
      .then((r) => r.data)
  },

  transcribe: (audio: MobileFileAsset) => {
    const form = new FormData()
    appendFile(form, 'file', audio)
    return api
      .post<{ transcript: string; statement: string; languages: string[] }>('/nlp/transcribe', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000,
      })
      .then((r) => r.data)
  },

  linkCheck: (text: string) =>
    api.post<LinkCheck>('/graph/check', { text }).then((r) => r.data),

  evidence: () =>
    api.get<{ id: string; filename?: string; category?: string; reference?: string | null; note?: string | null; ocr_status: string; indexed_tokens?: number | null }[]>('/fir/evidence').then((r) => r.data),

  evidenceBanks: () => api.get<{ id: string; name: string }[]>('/fir/evidence/banks').then((r) => r.data),

  searchEvidence: (q: string) =>
    api.get<{ id: string; filename: string; reference: string | null; position: number; tokens: number; content: string }[]>('/fir/evidence/search', { params: { q } }).then((r) => r.data),

  uploadEvidence: (payload: { category: string; file: MobileFileAsset; note?: string; bank_id?: string; reference?: string }) => {
    const form = new FormData()
    form.append('category', payload.category)
    appendFile(form, 'file', payload.file)
    if (payload.note) form.append('note', payload.note)
    if (payload.bank_id) form.append('bank_id', payload.bank_id)
    if (payload.reference) form.append('reference', payload.reference)
    return api
      .post<{ id: string }>('/fir/evidence', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data)
  },
}
