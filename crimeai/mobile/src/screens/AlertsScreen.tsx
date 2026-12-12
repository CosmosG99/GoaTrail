import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Card, EmptyState, Loader, PrimaryButton } from '@/components/ui'
import { cyberDemoText, demoPlace } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import { alertsApi } from '@/services'
import { severityColorHex, timeAgo } from '@/utils'

const SEVERITIES = ['', 'critical', 'high', 'medium', 'low']

export default function AlertsScreen({ navigation }: { navigation: { navigate: (s: string, p?: unknown) => void } }) {
  const [severity, setSeverity] = useState('')
  const [showResolved, setShowResolved] = useState(false)
  const qc = useQueryClient()

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['alerts', 'list', severity, showResolved],
    queryFn: () =>
      alertsApi.list({
        limit: 80,
        is_resolved: showResolved ? undefined : false,
        ...(severity ? { severity } : {}),
      }),
  })

  const markRead = useMutation({
    mutationFn: alertsApi.markRead,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['alerts'] }),
  })

  const resolve = useMutation({
    mutationFn: alertsApi.resolve,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['alerts'] }),
  })

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} tintColor={COLORS.accentBlue} />}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {SEVERITIES.map((sev) => (
          <Pressable key={sev || 'all'} onPress={() => setSeverity(sev)} style={[styles.chip, severity === sev && styles.chipActive]}>
            <Text style={[styles.chipText, severity === sev && { color: COLORS.textInverse }]}>{sev ? sev.toUpperCase() : 'All'}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setShowResolved((v) => !v)} style={[styles.chip, showResolved && styles.chipActive]}>
          <Text style={[styles.chipText, showResolved && { color: COLORS.textInverse }]}>Include Resolved</Text>
        </Pressable>
      </ScrollView>

      {isLoading ? (
        <Loader label="Loading live alertsâ€¦" />
      ) : (data?.items ?? []).length === 0 ? (
        <EmptyState title="No active alerts" description="All Goa cyber alerts matching this filter are clear." />
      ) : (
        <View style={{ gap: 10 }}>
          {(data?.items ?? []).map((a) => (
            <Card key={a.id} style={[!a.is_read && { borderLeftWidth: 3, borderLeftColor: COLORS.accentBlue }, { gap: 6 }]}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Badge label={a.severity} color={severityColorHex(a.severity)} />
                  <Text style={styles.typePill}>{a.alert_type.replace(/_/g, ' ')}</Text>
                </View>
                <Text style={styles.muted}>{timeAgo(a.created_at)}</Text>
              </View>
              <Text style={styles.title}>{cyberDemoText(a.title)}</Text>
              <Text style={styles.body}>{cyberDemoText(a.message)}</Text>
              {a.district ? <Text style={styles.muted}>Hub: {demoPlace(a.district)}</Text> : null}

              {(a.cases ?? []).length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(a.cases ?? []).slice(0, 3).map((c) => (
                    <Pressable key={c.id} onPress={() => navigation.navigate('Dossier', { id: c.id })} style={styles.caseChip}>
                      <Text style={styles.caseText}>{c.case_number ?? c.id.slice(0, 8)} Â· {demoPlace(c.district)}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                {!a.is_read && (
                  <PrimaryButton title="Mark Read" variant="secondary" onPress={() => markRead.mutate(a.id)} style={{ flex: 1, minHeight: 34, paddingVertical: 6 }} />
                )}
                {!a.is_resolved && (
                  <PrimaryButton title="Resolve" onPress={() => resolve.mutate(a.id)} style={{ flex: 1, minHeight: 34, paddingVertical: 6 }} />
                )}
              </View>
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
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgSecondary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typePill: { color: COLORS.textSecondary, fontSize: 11, textTransform: 'capitalize' },
  title: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  body: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },
  muted: { color: COLORS.textMuted, fontSize: 11 },
  caseChip: { backgroundColor: COLORS.bgPrimary, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  caseText: { color: COLORS.accentBlue, fontSize: 11, fontWeight: '600' },
})
