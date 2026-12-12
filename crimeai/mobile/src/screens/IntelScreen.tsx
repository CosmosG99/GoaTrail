import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Download, Radar } from 'lucide-react-native'
import { Badge, Card, EmptyState, Loader, PrimaryButton } from '@/components/ui'
import { demoPlace, demoPoint } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import { getErrorMessage, intelApi } from '@/services'
import { useAuthStore } from '@/store/auth'
import { crimeTypeLabel, formatDate, timeAgo } from '@/utils'

export default function IntelScreen() {
  const isOfficer = useAuthStore((s) => s.hasRole('police'))
  const [tab, setTab] = useState<'series' | 'custody'>('series')
  const series = useQuery({ queryKey: ['intel', 'series'], queryFn: () => intelApi.series(30) })
  const custody = useQuery({ queryKey: ['intel', 'custody'], queryFn: intelApi.custodyDeadlines, enabled: isOfficer })

  const detect = useMutation({
    mutationFn: intelApi.detectSeries,
    onSuccess: () => void series.refetch(),
  })

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.rowBetween}>
        <View style={styles.tabBar}>
          <Pressable onPress={() => setTab('series')} style={[styles.tabBtn, tab === 'series' && styles.tabBtnActive]}>
            <Text style={[styles.tabText, tab === 'series' && { color: COLORS.textInverse }]}>Fraud Rings</Text>
          </Pressable>
          {isOfficer && (
            <Pressable onPress={() => setTab('custody')} style={[styles.tabBtn, tab === 'custody' && styles.tabBtnActive]}>
              <Text style={[styles.tabText, tab === 'custody' && { color: COLORS.textInverse }]}>Custody Clocks</Text>
            </Pressable>
          )}
        </View>
        {isOfficer && (
          <PrimaryButton
            title="PDF"
            variant="secondary"
            icon={<Download size={13} color="#FFF" />}
            onPress={() => void Linking.openURL(intelApi.dailyBriefingUrl())}
            style={{ minHeight: 34, paddingVertical: 6 }}
          />
        )}
      </View>

      {tab === 'series' ? (
        series.isLoading ? (
          <Loader label="Loading Goa fraud ringsâ€¦" />
        ) : (
          <View style={{ gap: 10 }}>
            <PrimaryButton
              title="Re-run Ring Detection"
              variant="secondary"
              icon={<Radar size={14} color="#FFF" />}
              onPress={() => detect.mutate()}
              loading={detect.isPending}
            />
            {detect.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(detect.error)}</Text>}
            {(series.data?.data ?? []).length === 0 ? (
              <EmptyState title="No active fraud rings" />
            ) : (
              (series.data?.data ?? []).map((s) => (
                <Card key={s.series_id} style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.title}>{s.size} linked {crimeTypeLabel(s.crime_type)}</Text>
                    {s.cross_jurisdiction && <Badge label="Cross-station" color={COLORS.sevHigh} />}
                  </View>
                  <Text style={styles.mono}>{s.series_id}</Text>
                  <Text style={styles.meta}>
                    Goa Hubs: {s.districts.map(demoPlace).join(', ') || 'â€”'} Â· Footprint {s.radius_km.toFixed(1)} km Â· Cohesion {s.cohesion.toFixed(2)}
                  </Text>
                  <Text style={styles.meta}>
                    First {formatDate(s.first_seen, 'dd MMM')} Â· Last {timeAgo(s.last_seen)}
                  </Text>
                  {s.next_window && (
                    <Text style={{ color: COLORS.sevMedium, fontSize: 12 }}>
                      Next window {formatDate(s.next_window.from, 'dd MMM')} â€“ {formatDate(s.next_window.to, 'dd MMM')} near{' '}
                      {demoPoint(s.centroid.lat, s.centroid.lng).map((v) => v.toFixed(4)).join(', ')}
                    </Text>
                  )}
                </Card>
              ))
            )}
          </View>
        )
      ) : custody.isLoading ? (
        <Loader label="Loading BNSS custody deadlinesâ€¦" />
      ) : (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Card style={{ flex: 1 }}><Text style={styles.meta}>Open</Text><Text style={styles.big}>{custody.data?.total ?? 0}</Text></Card>
            <Card style={{ flex: 1 }}><Text style={styles.meta}>Due â‰¤15d</Text><Text style={[styles.big, { color: COLORS.sevMedium }]}>{custody.data?.due_soon ?? 0}</Text></Card>
            <Card style={{ flex: 1 }}><Text style={styles.meta}>Overdue</Text><Text style={[styles.big, { color: COLORS.sevHigh }]}>{custody.data?.overdue ?? 0}</Text></Card>
          </View>
          {(custody.data?.items ?? []).map((c) => (
            <Card key={c.crime_id} style={{ gap: 4 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{c.case_number ?? c.crime_id.slice(0, 8)}</Text>
                <Badge
                  label={c.days_remaining < 0 ? `${-c.days_remaining}d overdue` : `${c.days_remaining}d left`}
                  color={c.status === 'overdue' ? COLORS.sevHigh : c.status === 'due_soon' ? COLORS.sevMedium : COLORS.sevLow}
                />
              </View>
              <Text style={styles.meta}>
                {crimeTypeLabel(c.crime_type)} Â· {demoPlace(c.district)} Â· {c.limit_days}-day BNSS limit Â· Due {formatDate(c.deadline, 'dd MMM yyyy')}
              </Text>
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tabBar: { flexDirection: 'row', backgroundColor: COLORS.bgSecondary, borderRadius: 10, padding: 3, gap: 4 },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  tabBtnActive: { backgroundColor: COLORS.accentBlue },
  tabText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  title: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700', flex: 1 },
  mono: { color: COLORS.accentBlue, fontSize: 11 },
  meta: { color: COLORS.textMuted, fontSize: 12 },
  big: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '800', marginTop: 2 },
})
