import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import * as DocumentPicker from 'expo-document-picker'
import { FileUp } from 'lucide-react-native'
import { Badge, Card, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { getErrorMessage, integrationsApi } from '@/services'
import type { ImportReport } from '@/types'

export default function IntegrationsScreen() {
  const connectors = useQuery({ queryKey: ['integrations'], queryFn: integrationsApi.connectors })
  const [report, setReport] = useState<{ kind: string; data: ImportReport } | null>(null)

  const importMutation = useMutation({
    mutationFn: async (kind: 'cctns' | 'ncrp') => {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/csv', 'text/plain'],
        copyToCacheDirectory: true,
      })
      if (res.canceled || !res.assets.length) return null
      const f = res.assets[0]
      const data = await integrationsApi.importFile(
        kind === 'cctns' ? '/integrations/cctns/import' : '/integrations/ncrp/import',
        { uri: f.uri, name: f.name, mimeType: f.mimeType || 'application/octet-stream' },
      )
      return { kind, data }
    },
    onSuccess: (res) => {
      if (res) setReport(res)
    },
  })

  if (connectors.isLoading) return <Loader label="Loading external connectorsâ€¦" />

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Card style={{ gap: 10 }}>
        <SectionTitle title="Bulk Import Exports" subtitle="Import CCTNS JSON or NCRP 1930 CSV directly from device" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <PrimaryButton
            title="Import CCTNS"
            variant="secondary"
            icon={<FileUp size={14} color="#FFF" />}
            onPress={() => importMutation.mutate('cctns')}
            loading={importMutation.isPending}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Import NCRP 1930"
            icon={<FileUp size={14} color={COLORS.textInverse} />}
            onPress={() => importMutation.mutate('ncrp')}
            loading={importMutation.isPending}
            style={{ flex: 1 }}
          />
        </View>
        {importMutation.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(importMutation.error)}</Text>}
        {report && (
          <Text style={{ color: COLORS.sevLow, fontSize: 12 }}>
            {report.kind.toUpperCase()}: received {report.data.received} Â· created {report.data.created} Â· skipped {report.data.skipped} Â· errors {report.data.error_count}
          </Text>
        )}
      </Card>

      {(connectors.data ?? []).map((c) => (
        <Card key={c.id} style={{ gap: 6 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>{c.name}</Text>
            <Badge label={c.status} color={c.status === 'file' ? COLORS.sevLow : COLORS.accentBlue} />
          </View>
          <Text style={styles.muted}>{c.owner}</Text>
          <Text style={styles.body}>{c.onboarding}</Text>
          {c.guardrail ? <Text style={styles.muted}>Guardrail: {c.guardrail}</Text> : null}
        </Card>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  body: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },
  muted: { color: COLORS.textMuted, fontSize: 11 },
})
