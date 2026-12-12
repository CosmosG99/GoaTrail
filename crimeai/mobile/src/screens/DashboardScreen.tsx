import { useMemo } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Badge, Card, Loader, SectionTitle, StatCard } from '@/components/ui'
import { cyberDemoText, demoPlace } from '@/lib/cyberDemo'
import { crimeMapCategory } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { alertsApi, crimesApi, insightApi, mlApi } from '@/services'
import { useAlertsStore } from '@/store/alerts'
import { formatDate, formatNumber, monthName, riskColor, severityColorHex, timeAgo } from '@/utils'

export default function DashboardScreen() {
  const wsConnected = useAlertsStore((s) => s.wsConnected)
  const stats = useQuery({ queryKey: ['crimes', 'stats'], queryFn: () => crimesApi.stats() })
  const alerts = useQuery({ queryKey: ['alerts', 'recent'], queryFn: () => alertsApi.list({ limit: 5, is_resolved: false }) })
  const riskMap = useQuery({ queryKey: ['ml', 'risk-map'], queryFn: mlApi.getRiskMap })
  const forecast = useQuery({ queryKey: ['ml', 'shift-forecast'], queryFn: mlApi.getShiftForecast })
  const languages = useQuery({ queryKey: ['analytics', 'languages'], queryFn: insightApi.languages })

  const refreshing = stats.isFetching || alerts.isFetching
  const onRefresh = () => {
    void stats.refetch()
    void alerts.refetch()
    void riskMap.refetch()
    void forecast.refetch()
  }

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; count: number; color: string }>()
    for (const [type, count] of Object.entries(stats.data?.by_type ?? {})) {
      if (count <= 0) continue
      const { label, color } = crimeMapCategory(type)
      const cur = map.get(label)
      map.set(label, { label, count: (cur?.count ?? 0) + count, color })
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [stats.data])

  const maxCategory = Math.max(1, ...categoryBreakdown.map((c) => c.count))

  const monthData = useMemo(() => {
    const items = (stats.data?.by_month ?? []).slice(-8)
    const max = Math.max(1, ...items.map((m) => m.count))
    return { items, max }
  }, [stats.data])

  const riskDistricts = useMemo(() => {
    return Object.entries(riskMap.data?.data ?? {})
      .sort(([, a], [, b]) => b.score - a.score)
      .slice(0, 9)
  }, [riskMap.data])

  if (stats.isLoading) return <Loader label="Loading GoaTrail intelligenceâ€¦" />

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accentBlue} />}
    >
      <View style={styles.liveRow}>
        <View style={[styles.dot, { backgroundColor: wsConnected ? COLORS.sevLow : COLORS.sevMedium }]} />
        <Text style={styles.liveText}>
          {wsConnected ? 'Goa Live Alert Stream Active' : 'Connecting to Live Streamâ€¦'}
        </Text>
      </View>

      <View style={styles.kpiGrid}>
        <StatCard label="Cyber Cases" value={formatNumber(stats.data?.total_crimes ?? 0)} color={COLORS.sevHigh} />
        <StatCard label="Avg Daily" value={`${stats.data?.avg_daily_crimes ?? 0}/d`} color={COLORS.sevMedium} />
        <StatCard label="Unread Alerts" value={alerts.data?.unread_count ?? 0} color={COLORS.accentBlue} />
        <StatCard
          label="Peak Hour"
          value={stats.data?.most_active_hour == null ? 'â€”' : `${stats.data.most_active_hour}:00`}
          color={COLORS.accentPurple}
        />
      </View>

      {/* Monthly Trend */}
      <Card>
        <SectionTitle title="Cyber Fraud Trend" subtitle="Monthly incident volume" />
        <View style={styles.barChartRow}>
          {monthData.items.map((m) => {
            const pct = Math.max(8, Math.round((m.count / monthData.max) * 90))
            return (
              <View key={`${m.year}-${m.month}`} style={styles.barCol}>
                <Text style={styles.barCount}>{m.count}</Text>
                <View style={[styles.barFill, { height: pct }]} />
                <Text style={styles.barMonth}>{monthName(m.month)}</Text>
              </View>
            )
          })}
        </View>
      </Card>

      {/* Cyber Fraud Types */}
      <Card>
        <SectionTitle title="By Cyber Fraud Category" subtitle="Mapped across Goa Cyber Cell" />
        <View style={{ gap: 10 }}>
          {categoryBreakdown.slice(0, 8).map((c) => (
            <View key={c.label}>
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <View style={[styles.legendDot, { backgroundColor: c.color }]} />
                  <Text style={styles.itemLabel}>{c.label}</Text>
                </View>
                <Text style={styles.itemNum}>{formatNumber(c.count)}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.trackFill, { width: `${(c.count / maxCategory) * 100}%`, backgroundColor: c.color }]} />
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Goa Hub Risk Index */}
      <Card>
        <SectionTitle title="Goa Hub Risk Index" subtitle="0â€“100 harm & recency weighted" />
        {riskDistricts.length === 0 ? (
          <Text style={styles.muted}>No risk scores available yet.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {riskDistricts.map(([district, info]) => {
              const score = Math.round(info.score)
              const clr = riskColor(score)
              return (
                <View key={district}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemLabel}>{demoPlace(district)}</Text>
                    <Text style={[styles.itemNum, { color: clr }]}>{score}/100</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.trackFill, { width: `${Math.min(100, score)}%`, backgroundColor: clr }]} />
                  </View>
                </View>
              )
            })}
          </View>
        )}
      </Card>

      {/* 24h Shift Forecast */}
      <Card>
        <SectionTitle title="Shift Forecast â€” Next 24 Hours" subtitle="Predicted risk per Goa hub" />
        {(forecast.data?.data ?? []).length === 0 ? (
          <Text style={styles.muted}>No shift forecast ready.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {(forecast.data?.data ?? []).map((block) => (
              <View key={block.block_start} style={styles.shiftBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.shiftTitle}>{block.shift.toUpperCase()} SHIFT</Text>
                  <Text style={styles.muted}>{formatDate(block.block_start, 'HH:mm')}</Text>
                </View>
                {block.predictions.slice(0, 3).map((p) => (
                  <View key={p.district} style={[styles.rowBetween, { marginTop: 6 }]}>
                    <Text style={styles.itemLabel}>{demoPlace(p.district)}</Text>
                    <Badge label={`${Math.round(p.probability * 100)}%`} color={severityColorHex(p.risk_level)} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Recent Alerts */}
      <Card>
        <SectionTitle title="Recent Alerts" />
        {(alerts.data?.items ?? []).length === 0 ? (
          <Text style={styles.muted}>No active alerts.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {(alerts.data?.items ?? []).slice(0, 5).map((a) => (
              <View key={a.id} style={styles.alertRow}>
                <View style={styles.rowBetween}>
                  <Badge label={a.severity} color={severityColorHex(a.severity)} />
                  <Text style={styles.muted}>{timeAgo(a.created_at)}</Text>
                </View>
                <Text style={styles.alertTitle}>{cyberDemoText(a.title)}</Text>
                {a.district ? <Text style={styles.muted}>{demoPlace(a.district)}</Text> : null}
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Language Mix */}
      {languages.data && (
        <Card>
          <SectionTitle
            title="FIR Languages"
            subtitle={`${languages.data.supported.length - 1} Indian languages Â· ${languages.data.embedding_model}`}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {languages.data.counts.slice(0, 10).map((l) => (
              <View key={l.code} style={styles.langPill}>
                <Text style={styles.langText}>{l.name}: {l.count}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 14, paddingBottom: 110 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  barChartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 125, paddingTop: 12 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barCount: { color: COLORS.textMuted, fontSize: 10 },
  barFill: { width: 16, borderRadius: 4, backgroundColor: COLORS.accentBlue },
  barMonth: { color: COLORS.textSecondary, fontSize: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  itemLabel: { color: COLORS.textPrimary, fontSize: 12, flexShrink: 1 },
  itemNum: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  track: { height: 6, backgroundColor: COLORS.bgPrimary, borderRadius: 4, marginTop: 4, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4 },
  shiftBox: { backgroundColor: COLORS.bgPrimary, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.borderSubtle },
  shiftTitle: { color: COLORS.accentCyan, fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  alertRow: { borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle, paddingBottom: 8, gap: 4 },
  alertTitle: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  muted: { color: COLORS.textMuted, fontSize: 11 },
  langPill: { backgroundColor: COLORS.bgElevated, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.borderSubtle },
  langText: { color: COLORS.textSecondary, fontSize: 11 },
})
