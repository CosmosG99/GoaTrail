import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useNavigation, useRoute } from '@react-navigation/native'
import GoaLeafletMap from '@/components/GoaLeafletMap'
import { Badge, Card, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { cyberDemoText, demoPlace, demoPoint } from '@/lib/cyberDemo'
import { crimeColor, NODE_COLORS, NODE_LABELS } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { insightApi } from '@/services'
import { crimeTypeLabel, formatDate } from '@/utils'

export default function DossierScreen() {
  const route = useRoute<{ key: string; name: string; params: { id: string } }>()
  const navigation = useNavigation<{ navigate: (s: string, p?: unknown) => void }>()
  const { id } = route.params
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dossier', id],
    queryFn: () => insightApi.dossier(id),
  })

  if (isLoading) return <Loader label="Assembling Goa case dossierâ€¦" />
  if (isError || !data) {
    return (
      <View style={styles.root}>
        <Text style={{ color: COLORS.sevHigh, padding: 20 }}>Case dossier could not be loaded.</Text>
      </View>
    )
  }

  const c = data.case
  const pt = demoPoint(c.latitude, c.longitude)

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Card style={{ gap: 6 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.caseNo}>{c.case_number ?? c.id.slice(0, 8)}</Text>
          <Badge label={`Severity ${c.severity}/5`} color={crimeColor(c.crime_type)} />
        </View>
        <Text style={styles.title}>{crimeTypeLabel(c.crime_type)}</Text>
        <Text style={styles.meta}>
          {demoPlace(c.district)} Â· {demoPlace(c.city)} Â· {formatDate(c.occurred_at, 'dd MMM yyyy, HH:mm')}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <PrimaryButton title="Swarm Futures" variant="secondary" onPress={() => navigation.navigate('Swarm', { id: c.id })} style={{ flex: 1 }} />
          <PrimaryButton title="Link Network" onPress={() => navigation.navigate('Links')} style={{ flex: 1 }} />
        </View>
      </Card>

      <GoaLeafletMap
        height={210}
        center={pt}
        zoom={13}
        markers={[{ id: c.id, lat: pt[0], lng: pt[1], color: crimeColor(c.crime_type), radius: 7, title: crimeTypeLabel(c.crime_type), subtitle: demoPlace(c.district) }]}
        circles={[{ lat: pt[0], lng: pt[1], radiusMeters: 1000, color: COLORS.accentBlue }]}
      />

      {data.custody && (
        <Card style={{ borderColor: COLORS.sevMedium }}>
          <Text style={{ color: COLORS.sevMedium, fontSize: 12, fontWeight: '700' }}>
            BNSS s.187(3) CUSTODY CLOCK Â· {data.custody.days_remaining} DAYS LEFT
          </Text>
          <Text style={styles.meta}>
            {data.custody.limit_days}-day limit Â· Due {formatDate(data.custody.deadline, 'dd MMM yyyy')}
          </Text>
        </Card>
      )}

      <Card style={{ gap: 6 }}>
        <SectionTitle
          title="FIR Narrative"
          subtitle={`${data.narrative.language.name} Â· ${data.narrative.language.script}${data.narrative.redacted ? ' Â· PII redacted' : ''}`}
        />
        <Text style={styles.body}>{cyberDemoText(data.narrative.text || 'No narrative recorded.')}</Text>
      </Card>

      {data.legal && data.legal.mapped.length > 0 && (
        <Card style={{ gap: 6 }}>
          <SectionTitle title={`Legal Sections (${data.legal.governing_code})`} />
          {data.legal.mapped.map((m, i) => (
            <View key={i} style={styles.rowBorder}>
              <Text style={styles.mono}>
                {m.ipc ? `IPC ${m.ipc}` : 'â€”'} â†’ {m.bns ? `BNS ${m.bns}` : 'no equivalent'}
              </Text>
              <Text style={styles.meta}>{m.offence ?? m.note}</Text>
            </View>
          ))}
        </Card>
      )}

      {data.linked_entities.length > 0 && (
        <Card style={{ gap: 6 }}>
          <SectionTitle title="Linked Identifiers" />
          {data.linked_entities.map((e) => (
            <View key={e.id} style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: NODE_COLORS[e.type] ?? '#94a3b8' }} />
                <Text style={styles.body}>{e.label}</Text>
              </View>
              <Text style={styles.meta}>{NODE_LABELS[e.type] ?? e.type} Â· {e.case_count ?? 1} cases</Text>
            </View>
          ))}
        </Card>
      )}

      {data.similar_cases.length > 0 && (
        <Card style={{ gap: 8 }}>
          <SectionTitle title="Similar Modus Operandi" subtitle="Cross-language semantic matches" />
          {data.similar_cases.map((s) => (
            <Pressable key={s.id} onPress={() => navigation.navigate('Dossier', { id: s.id })} style={styles.rowBorder}>
              <View style={styles.rowBetween}>
                <Text style={styles.caseNo}>{s.case_number ?? s.id.slice(0, 8)} Â· {crimeTypeLabel(s.crime_type)}</Text>
                <Badge label={`${Math.round(s.similarity * 100)}%`} color={COLORS.accentBlue} />
              </View>
              <Text style={styles.meta}>{demoPlace(s.district)} Â· {cyberDemoText(s.description)}</Text>
            </Pressable>
          ))}
        </Card>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  caseNo: { color: COLORS.accentBlue, fontSize: 12, fontWeight: '700' },
  title: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700' },
  body: { color: COLORS.textPrimary, fontSize: 13, lineHeight: 19 },
  meta: { color: COLORS.textMuted, fontSize: 12 },
  mono: { color: COLORS.accentPurple, fontSize: 12, fontWeight: '700' },
  rowBorder: { borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, paddingTop: 6, gap: 2 },
})
