import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { Camera, FileUp, Mic, Sparkles, Square } from 'lucide-react-native'
import { Badge, Card, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { cyberDemoText, demoPlace } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import { firApi, getErrorMessage } from '@/services'
import { useAuthStore } from '@/store/auth'
import { crimeTypeLabel, formatDate } from '@/utils'
import type { FIRReport, GeminiBrief } from '@/types'

export default function FIRScreen({ navigation }: { navigation: { navigate: (s: string, p?: unknown) => void } }) {
  const isOfficer = useAuthStore((s) => s.hasRole('police'))
  const qc = useQueryClient()
  const [firNumber, setFirNumber] = useState('')
  const [rawText, setRawText] = useState('')
  const [selectedFir, setSelectedFir] = useState<FIRReport | null>(null)
  const [brief, setBrief] = useState<GeminiBrief | null>(null)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const recorderState = useAudioRecorderState(recorder)
  const [statusMsg, setStatusMsg] = useState('')

  const firs = useQuery({ queryKey: ['fir', 'list'], queryFn: () => firApi.list({ limit: 30 }) })

  const submitText = useMutation({
    mutationFn: () => firApi.submit({ fir_number: firNumber.trim(), raw_text: rawText.trim() }),
    onSuccess: (created) => {
      setStatusMsg(`Submitted ${created.fir_number} for Goa NLP analysis.`)
      setFirNumber('')
      setRawText('')
      setSelectedFir(created)
      void qc.invalidateQueries({ queryKey: ['fir'] })
    },
  })

  const uploadDoc = useMutation({
    mutationFn: async () => {
      if (!firNumber.trim()) throw new Error('Enter an FIR number first (e.g. GA-PNJ-0042/2026).')
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'text/plain'],
        copyToCacheDirectory: true,
      })
      if (res.canceled || !res.assets.length) return null
      const file = res.assets[0]
      return firApi.upload(firNumber.trim(), {
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType || 'application/pdf',
      })
    },
    onSuccess: (created) => {
      if (!created) return
      setStatusMsg(`Uploaded ${created.fir_number}. Worker queued for OCR & link graph.`)
      setFirNumber('')
      setSelectedFir(created)
      void qc.invalidateQueries({ queryKey: ['fir'] })
    },
  })

  const scanOcr = useMutation({
    mutationFn: async () => {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) throw new Error('Camera permission is required to scan an FIR.')
      const photo = await ImagePicker.launchCameraAsync({ quality: 0.85 })
      if (photo.canceled || !photo.assets.length) return null
      const asset = photo.assets[0]
      return firApi.handwritingOcr({
        uri: asset.uri,
        name: 'fir-scan.jpg',
        mimeType: asset.mimeType || 'image/jpeg',
      })
    },
    onSuccess: (res) => {
      if (!res) return
      setRawText((prev) => (prev ? `${prev}\n\n${res.text}` : res.text))
      setStatusMsg(`Transcribed ${res.chars} characters from FIR scan.`)
    },
  })

  const transcribeMutation = useMutation({
    mutationFn: (uri: string) =>
      firApi.transcribe({ uri, name: 'complaint.m4a', mimeType: 'audio/m4a' }),
    onSuccess: (res) => {
      setRawText((prev) => (prev ? `${prev}\n\n${res.statement}` : res.statement))
      setStatusMsg(`Voice transcribed (${res.languages.join(', ')}).`)
    },
  })

  const toggleVoice = async () => {
    if (recorderState.isRecording) {
      await recorder.stop()
      const uri = recorder.uri
      if (uri) transcribeMutation.mutate(uri)
      return
    }
    const perm = await requestRecordingPermissionsAsync()
    if (!perm.granted) {
      setStatusMsg('Microphone permission is required for voice complaints.')
      return
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
    await recorder.prepareToRecordAsync()
    recorder.record()
    setStatusMsg('Recording spoken complaintâ€¦ tap Stop Audio when done.')
  }

  const previewBrief = useMutation({
    mutationFn: () => firApi.geminiPreview(rawText.trim()),
    onSuccess: (data) => setBrief(data),
  })

  const firBrief = useMutation({
    mutationFn: (id: string) => firApi.geminiBrief(id),
    onSuccess: (data) => setBrief(data),
  })

  const anyError =
    submitText.error ?? uploadDoc.error ?? scanOcr.error ?? transcribeMutation.error ?? previewBrief.error ?? firBrief.error

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {isOfficer && (
        <Card style={{ gap: 10 }}>
          <SectionTitle title="FIR Intake & Field Scan" subtitle="Supports 13 Indian languages, handwriting OCR & voice" />
          <TextInput
            value={firNumber}
            onChangeText={setFirNumber}
            placeholder="FIR Number (e.g. GA-PNJ-0042/2026)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
          <TextInput
            value={rawText}
            onChangeText={setRawText}
            multiline
            numberOfLines={5}
            placeholder="Paste or dictate cyber-fraud complaint narrativeâ€¦"
            placeholderTextColor={COLORS.textMuted}
            style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]}
          />

          <View style={styles.toolRow}>
            <PrimaryButton
              title="Scan FIR"
              variant="secondary"
              icon={<Camera size={14} color="#FFF" />}
              onPress={() => scanOcr.mutate()}
              loading={scanOcr.isPending}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title={recorderState.isRecording ? 'Stop Audio' : 'Voice Note'}
              variant={recorderState.isRecording ? 'danger' : 'secondary'}
              icon={recorderState.isRecording ? <Square size={14} color="#FFF" /> : <Mic size={14} color="#FFF" />}
              onPress={() => void toggleVoice()}
              loading={transcribeMutation.isPending}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Upload PDF"
              variant="secondary"
              icon={<FileUp size={14} color="#FFF" />}
              onPress={() => uploadDoc.mutate()}
              loading={uploadDoc.isPending}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.toolRow}>
            <PrimaryButton
              title="AI Brief Preview"
              variant="secondary"
              icon={<Sparkles size={14} color="#FFF" />}
              onPress={() => previewBrief.mutate()}
              loading={previewBrief.isPending}
              disabled={rawText.trim().length < 20}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Submit FIR"
              onPress={() => submitText.mutate()}
              loading={submitText.isPending}
              disabled={!firNumber.trim() || rawText.trim().length < 10}
              style={{ flex: 1 }}
            />
          </View>

          {statusMsg ? <Text style={{ color: COLORS.sevLow, fontSize: 12 }}>{statusMsg}</Text> : null}
          {anyError ? <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(anyError)}</Text> : null}
        </Card>
      )}

      {brief && (
        <Card style={{ borderColor: COLORS.accentPurple, gap: 8 }}>
          <View style={styles.rowBetween}>
            <Text style={{ color: COLORS.accentPurple, fontSize: 12, fontWeight: '700' }}>AI CASE BRIEF ({brief.governing_code})</Text>
            <Badge label={brief.model} color={COLORS.accentPurple} />
          </View>
          <Text style={styles.title}>{brief.offence}</Text>
          <Text style={styles.body}>{brief.summary}</Text>
          {brief.english ? <Text style={styles.muted}>Translation: {brief.english}</Text> : null}
          {brief.suggested_sections.length > 0 && (
            <View style={{ gap: 4 }}>
              <Text style={styles.subHead}>Suggested Sections</Text>
              {brief.suggested_sections.map((s, idx) => (
                <Text key={idx} style={styles.muted}>â€¢ {s.code} {s.section} â€” {s.reason}</Text>
              ))}
            </View>
          )}
        </Card>
      )}

      <SectionTitle title="Submitted FIRs" subtitle={`${firs.data?.total ?? 0} total`} />
      {firs.isLoading ? (
        <Loader label="Loading FIR queueâ€¦" />
      ) : (
        <View style={{ gap: 10 }}>
          {(firs.data?.items ?? []).slice(0, 25).map((f) => (
            <Pressable key={f.id} onPress={() => setSelectedFir(selectedFir?.id === f.id ? null : f)}>
              <Card style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.firNo}>{f.fir_number}</Text>
                  <Badge
                    label={f.nlp_status}
                    color={f.nlp_status === 'completed' ? COLORS.sevLow : f.nlp_status === 'failed' ? COLORS.sevHigh : COLORS.sevMedium}
                  />
                </View>
                <Text style={styles.body} numberOfLines={selectedFir?.id === f.id ? undefined : 3}>
                  {cyberDemoText(f.text)}
                </Text>
                <Text style={styles.muted}>
                  {f.language ?? 'â€”'} Â· {formatDate(f.created_at, 'dd MMM yyyy')}
                  {f.extracted_entities?.crime_type ? ` Â· ${crimeTypeLabel(f.extracted_entities.crime_type)}` : ''}
                  {f.extracted_entities?.primary_location ? ` Â· ${demoPlace(f.extracted_entities.primary_location)}` : ''}
                </Text>
                {selectedFir?.id === f.id && (
                  <View style={styles.toolRow}>
                    {isOfficer && (
                      <PrimaryButton
                        title="Generate AI Brief"
                        variant="secondary"
                        icon={<Sparkles size={13} color="#FFF" />}
                        onPress={() => firBrief.mutate(f.id)}
                        loading={firBrief.isPending}
                        style={{ flex: 1 }}
                      />
                    )}
                    {f.crime_id && (
                      <PrimaryButton
                        title="Open Dossier"
                        onPress={() => navigation.navigate('Dossier', { id: f.crime_id })}
                        style={{ flex: 1 }}
                      />
                    )}
                  </View>
                )}
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  toolRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  firNo: { color: COLORS.accentBlue, fontSize: 13, fontWeight: '700' },
  title: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  body: { color: COLORS.textPrimary, fontSize: 13, lineHeight: 19 },
  muted: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16 },
  subHead: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
})
