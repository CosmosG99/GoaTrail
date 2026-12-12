import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock, ShieldAlert, Sparkles } from 'lucide-react-native'
import { Badge, Card, EmptyState, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { banksApi, getErrorMessage } from '@/services'
import { rupees } from '@/utils'
import type { BankReportItem, ScamRecommendation } from '@/types'

const BANDS = ['All', 'Above â‚¹5 lakh', 'Exactly â‚¹5 lakh', 'Below â‚¹5 lakh', 'Unknown']
const isFiveLakhOrMore = (r: BankReportItem) => r.band === 'Above â‚¹5 lakh' || r.band === 'Exactly â‚¹5 lakh'

export default function BanksScreen() {
  const [band, setBand] = useState('All')
  const [plan, setPlan] = useState<ScamRecommendation | null>(null)
  const [activeBank, setActiveBank] = useState<string | null>(null)

  const summaries = useQuery({ queryKey: ['bank-summaries'], queryFn: banksApi.summaries })
  const statusQuery = useQuery({ queryKey: ['bank-rec-status'], queryFn: banksApi.recommendationStatus })

  const recommend = useMutation({
    mutationFn: (bank?: string) => banksApi.recommend(bank),
    onMutate: (bank) => setActiveBank(bank ?? '__all__'),
    onSuccess: (data) => setPlan(data),
    onSettled: () => setActiveBank(null),
  })

  const totals = useMemo(() => {
    const all = (summaries.data ?? []).flatMap((g) => g.reports)
    const above = all.filter(isFiveLakhOrMore)
    const below = all.filter((r) => r.band === 'Below â‚¹5 lakh')
    return {
      aboveCount: above.length,
      aboveSum: above.reduce((s, r) => s + (r.amount ?? 0), 0),
      belowCount: below.length,
      belowSum: below.reduce((s, r) => s + (r.amount ?? 0), 0),
    }
  }, [summaries.data])

  if (summaries.isLoading) return <Loader label="Loading Goa bank & UPI triageâ€¦" />

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <SectionTitle
        title="Goa Bank & UPI Scam Triage"
        subtitle="Separated at the â‚¹5,00,000 escalation threshold"
      />

      <PrimaryButton
        title={activeBank === '__all__' && recommend.isPending ? 'Generating AI Action Planâ€¦' : 'AI Priority Recommendation (All Banks)'}
        icon={<Sparkles size={15} color={COLORS.textInverse} />}
        onPress={() => recommend.mutate(undefined)}
        loading={activeBank === '__all__' && recommend.isPending}
        disabled={!summaries.data?.length}
      />

      {statusQuery.data && !statusQuery.data.enabled && (
        <Text style={styles.warnText}>Set GROQ_API_KEY or GEMINI_API_KEY in backend/.env to enable AI recommendations.</Text>
      )}
      {recommend.isError && <Text style={styles.errText}>{getErrorMessage(recommend.error)}</Text>}

      {/* Separated Tiers */}
      <View style={styles.tierRow}>
        <Card style={[styles.tierCard, { borderColor: 'rgba(239,68,68,0.45)' }]}>
          <View style={styles.rowGap}>
            <ShieldAlert size={14} color={COLORS.sevHigh} />
            <Text style={[styles.tierLabel, { color: COLORS.sevHigh }]}>â‰¥ â‚¹5 LAKHS Â· ACT NOW</Text>
          </View>
          <Text style={styles.tierVal}>{totals.aboveCount} cases</Text>
          <Text style={styles.tierSum}>{rupees.format(totals.aboveSum)}</Text>
          <Text style={styles.muted}>Immediate NCRP 1930 lien freeze (&lt; 15 min)</Text>
        </Card>

        <Card style={[styles.tierCard, { borderColor: 'rgba(59,130,246,0.45)' }]}>
          <View style={styles.rowGap}>
            <Clock size={14} color={COLORS.accentBlue} />
            <Text style={[styles.tierLabel, { color: COLORS.accentBlue }]}>&lt; â‚¹5 LAKHS Â· TRIAGE</Text>
          </View>
          <Text style={styles.tierVal}>{totals.belowCount} cases</Text>
          <Text style={styles.tierSum}>{rupees.format(totals.belowSum)}</Text>
          <Text style={styles.muted}>Standard batch review (4â€“24 hrs)</Text>
        </Card>
      </View>

      {plan && (
        <Card style={{ borderColor: COLORS.accentPurple, gap: 10 }}>
          <View style={styles.rowBetween}>
            <View style={styles.rowGap}>
              <Sparkles size={14} color={COLORS.accentPurple} />
              <Text style={styles.aiTitle}>{plan.scope}</Text>
            </View>
            <Badge label={`${plan.provider} Â· ${plan.model}`} color={COLORS.accentPurple} />
          </View>
          {plan.headline ? <Text style={styles.headline}>{plan.headline}</Text> : null}

          <View style={styles.planBox}>
            <View style={styles.rowBetween}>
              <Text style={[styles.planHead, { color: COLORS.sevHigh }]}>â‰¥ â‚¹5 Lakh Plan</Text>
              <Text style={styles.muted}>{plan.above_5l.sla}</Text>
            </View>
            <Text style={styles.bodyText}>{plan.above_5l.summary}</Text>
            {plan.above_5l.actions.map((a, i) => (
              <View key={i} style={styles.bulletRow}>
                <AlertTriangle size={12} color={COLORS.sevHigh} />
                <Text style={styles.bulletText}>{a}</Text>
              </View>
            ))}
          </View>

          <View style={styles.planBox}>
            <View style={styles.rowBetween}>
              <Text style={[styles.planHead, { color: COLORS.accentBlue }]}>&lt; â‚¹5 Lakh Plan</Text>
              <Text style={styles.muted}>{plan.below_5l.sla}</Text>
            </View>
            <Text style={styles.bodyText}>{plan.below_5l.summary}</Text>
            {plan.below_5l.actions.map((a, i) => (
              <Text key={i} style={styles.bulletText}>â€¢ {a}</Text>
            ))}
          </View>

          {plan.case_actions.length > 0 && (
            <View style={{ gap: 6 }}>
              <Text style={styles.subHead}>Case Action Priority</Text>
              {plan.case_actions.map((ca) => (
                <View key={ca.reference} style={styles.caseActionRow}>
                  <Text style={styles.caseRef}>{ca.reference} Â· {ca.tier} Â· {ca.when_to_act}</Text>
                  <Text style={styles.muted}>{ca.recommended_action}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {BANDS.map((b) => (
          <Pressable key={b} onPress={() => setBand(b)} style={[styles.chip, band === b && styles.chipActive]}>
            <Text style={[styles.chipText, band === b && { color: COLORS.textInverse }]}>{b}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {(summaries.data ?? []).length === 0 ? (
        <EmptyState title="No bank-linked cyber cases yet" />
      ) : (
        (summaries.data ?? []).map((group) => {
          const visible = band === 'All' ? group.reports : group.reports.filter((r) => r.band === band)
          if (!visible.length) return null
          const above = visible.filter(isFiveLakhOrMore)
          const below = visible.filter((r) => !isFiveLakhOrMore(r))
          return (
            <Card key={group.bank} style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bankName}>{group.bank}</Text>
                  <Text style={styles.muted}>
                    {group.reports.length} reports Â· {rupees.format(group.total_reported)}
                  </Text>
                </View>
                <PrimaryButton
                  title="AI Plan"
                  variant="secondary"
                  icon={<Sparkles size={13} color="#FFF" />}
                  onPress={() => recommend.mutate(group.bank)}
                  loading={activeBank === group.bank && recommend.isPending}
                  style={{ minHeight: 34, paddingVertical: 6 }}
                />
              </View>

              {above.length > 0 && (
                <View style={styles.tierSection}>
                  <Text style={[styles.subHead, { color: COLORS.sevHigh }]}>â‰¥ â‚¹5 Lakh Â· Immediate ({above.length})</Text>
                  {above.map((r) => (
                    <View key={r.id} style={styles.reportRow}>
                      <Text style={styles.reportTitle}>{r.reference} Â· {r.amount != null ? rupees.format(r.amount) : 'Unknown'}</Text>
                      <Text style={styles.muted}>{r.priority} priority Â· {r.reasons.join(' Â· ')}</Text>
                    </View>
                  ))}
                </View>
              )}

              {below.length > 0 && (
                <View style={styles.tierSection}>
                  <Text style={[styles.subHead, { color: COLORS.accentBlue }]}>&lt; â‚¹5 Lakh / Unspecified ({below.length})</Text>
                  {below.slice(0, 8).map((r) => (
                    <View key={r.id} style={styles.reportRow}>
                      <Text style={styles.reportTitle}>{r.reference} Â· {r.amount != null ? rupees.format(r.amount) : 'Unknown'}</Text>
                      <Text style={styles.muted}>{r.priority} priority Â· {r.reasons.join(' Â· ')}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          )
        })
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  tierRow: { flexDirection: 'row', gap: 10 },
  tierCard: { flex: 1, gap: 4 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tierLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  tierVal: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  tierSum: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  muted: { color: COLORS.textMuted, fontSize: 11 },
  warnText: { color: COLORS.sevMedium, fontSize: 12 },
  errText: { color: COLORS.sevHigh, fontSize: 12 },
  aiTitle: { color: COLORS.accentPurple, fontSize: 12, fontWeight: '700' },
  headline: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  planBox: { backgroundColor: COLORS.bgPrimary, borderRadius: 10, padding: 10, gap: 6, borderWidth: 1, borderColor: COLORS.borderSubtle },
  planHead: { fontSize: 12, fontWeight: '700' },
  bodyText: { color: COLORS.textSecondary, fontSize: 12 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  bulletText: { color: COLORS.textPrimary, fontSize: 12, flex: 1 },
  subHead: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  caseActionRow: { borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, paddingTop: 6 },
  caseRef: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '600' },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
  },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  bankName: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  tierSection: { borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, paddingTop: 8, gap: 6 },
  reportRow: { backgroundColor: COLORS.bgPrimary, padding: 8, borderRadius: 8 },
  reportTitle: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '600' },
})
