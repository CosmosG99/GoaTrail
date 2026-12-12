import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as DocumentPicker from 'expo-document-picker'
import { FileUp, Search } from 'lucide-react-native'
import { Card, EmptyState, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { firApi, getErrorMessage } from '@/services'
import type { MobileFileAsset } from '@/services/auth'
import { useAuthStore } from '@/store/auth'

const CATEGORIES = ['UPI Transaction Receipt', 'Screenshot', 'Bank statement', 'Other proof']

export default function EvidenceScreen() {
  const staff = useAuthStore((s) => s.hasRole('analyst'))
  const qc = useQueryClient()
  const [category, setCategory] = useState(CATEGORIES[0])
  const [note, setNote] = useState('')
  const [reference, setReference] = useState('')
  const [bankId, setBankId] = useState('')
  const [file, setFile] = useState<MobileFileAsset | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [receipt, setReceipt] = useState('')

  const uploads = useQuery({ queryKey: ['victim-evidence'], queryFn: firApi.evidence })
  const banks = useQuery({ queryKey: ['evidence-banks'], queryFn: firApi.evidenceBanks, enabled: !staff })
  const search = useMutation({ mutationFn: (q: string) => firApi.searchEvidence(q) })

  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Select a file to upload.')
      return firApi.uploadEvidence({
        category,
        file,
        note: note.trim() || undefined,
        bank_id: bankId || undefined,
        reference: reference.trim() || undefined,
      })
    },
    onSuccess: () => {
      setReceipt('Evidence sealed with SHA-256 and submitted.')
      setFile(null)
      setNote('')
      setReference('')
      void qc.invalidateQueries({ queryKey: ['victim-evidence'] })
    },
  })

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*', 'text/plain'],
      copyToCacheDirectory: true,
    })
    if (!res.canceled && res.assets.length) {
      const a = res.assets[0]
      setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream' })
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {staff ? (
        <Card style={{ gap: 10 }}>
          <SectionTitle title="Search Evidence Text" subtitle="Keywords or transaction reference" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="UPI ref, bank handle, keywordâ€¦"
              placeholderTextColor={COLORS.textMuted}
              style={[styles.input, { flex: 1 }]}
            />
            <PrimaryButton
              title="Search"
              icon={<Search size={14} color={COLORS.textInverse} />}
              onPress={() => searchQuery.trim().length >= 2 && search.mutate(searchQuery.trim())}
              loading={search.isPending}
            />
          </View>
          {search.isError && <Text style={styles.err}>{getErrorMessage(search.error)}</Text>}
          {(search.data ?? []).map((hit) => (
            <View key={`${hit.id}-${hit.position}`} style={styles.hitRow}>
              <Text style={styles.hitTitle}>{hit.filename}</Text>
              <Text style={styles.muted}>{hit.reference ? `${hit.reference} Â· ` : ''}Passage {hit.position}</Text>
              <Text style={styles.body}>{hit.content}</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <SectionTitle title="Upload Supporting Evidence" subtitle="SHA-256 hashed on upload to preserve integrity" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {CATEGORIES.map((c) => (
              <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}>
                <Text style={[styles.chipText, category === c && { color: COLORS.textInverse }]}>{c}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <PrimaryButton
            title={file ? `Selected: ${file.name}` : 'Select File (PDF, Image, TXT)'}
            variant="secondary"
            icon={<FileUp size={15} color="#FFF" />}
            onPress={() => void pickFile()}
          />

          <TextInput value={note} onChangeText={setNote} placeholder="Evidence note (optional)" placeholderTextColor={COLORS.textMuted} style={styles.input} />
          <TextInput value={reference} onChangeText={setReference} placeholder="FIR / Complaint reference (optional)" placeholderTextColor={COLORS.textMuted} style={styles.input} />

          {(banks.data ?? []).length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {(banks.data ?? []).map((b) => (
                <Pressable key={b.id} onPress={() => setBankId(bankId === b.id ? '' : b.id)} style={[styles.chip, bankId === b.id && styles.chipActive]}>
                  <Text style={[styles.chipText, bankId === b.id && { color: COLORS.textInverse }]}>{b.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <PrimaryButton title="Upload & Seal Evidence" onPress={() => upload.mutate()} loading={upload.isPending} disabled={!file} />
          {upload.isError && <Text style={styles.err}>{getErrorMessage(upload.error)}</Text>}
          {receipt ? <Text style={{ color: COLORS.sevLow, fontSize: 12 }}>{receipt}</Text> : null}
        </Card>
      )}

      <SectionTitle title={staff ? 'Evidence Submissions' : 'My Evidence Uploads'} />
      {uploads.isLoading ? (
        <Loader />
      ) : (uploads.data ?? []).length === 0 ? (
        <EmptyState title="No evidence uploads yet" />
      ) : (
        <View style={{ gap: 8 }}>
          {(uploads.data ?? []).map((item) => (
            <Card key={item.id} style={{ gap: 4 }}>
              <Text style={styles.hitTitle}>{item.filename ?? 'Sealed Submission'}</Text>
              <Text style={styles.muted}>
                {[item.category, item.reference, item.ocr_status].filter(Boolean).join(' Â· ')}
              </Text>
              {item.note ? <Text style={styles.body}>{item.note}</Text> : null}
            </Card>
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
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgPrimary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  hitRow: { borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, paddingTop: 8, gap: 3 },
  hitTitle: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  body: { color: COLORS.textSecondary, fontSize: 12 },
  muted: { color: COLORS.textMuted, fontSize: 11 },
  err: { color: COLORS.sevHigh, fontSize: 12 },
})
