import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Play } from 'lucide-react-native'
import { Card, PrimaryButton, SectionTitle } from '@/components/ui'
import { useDistricts } from '@/hooks/useDistricts'
import { demoPlace } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import { getErrorMessage, mlApi } from '@/services'
import { crimeTypeLabel } from '@/utils'
import type { SimulationResult } from '@/types'

export default function SimulationScreen() {
  const districts = useDistricts()
  const [scenario, setScenario] = useState('patrol_increase')
  const [district, setDistrict] = useState('')
  const [numSims, setNumSims] = useState(200)
  const [addedOfficers, setAddedOfficers] = useState(15)
  const [result, setResult] = useState<SimulationResult | null>(null)

  const scenarios = useQuery({ queryKey: ['simulation', 'scenarios'], queryFn: mlApi.getScenarios })

  useEffect(() => {
    if (!district && districts.length) setDistrict(districts[0].name)
  }, [district, districts])

  const runMutation = useMutation({
    mutationFn: () =>
      mlApi.runSimulation({
        scenario,
        district,
        parameters: scenario === 'patrol_increase' ? { current_officers: 40, additional_officers: addedOfficers } : { coverage_pct: 60, duration_days: 7 },
        num_simulations: numSims,
      }),
    onSuccess: (res) => setResult(res),
  })

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Card style={{ gap: 10 }}>
        <SectionTitle title="Goa What-If Simulation" subtitle="Monte Carlo intervention model" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(scenarios.data ?? []).map((s) => (
            <Pressable key={s.id} onPress={() => setScenario(s.id)} style={[styles.chip, scenario === s.id && styles.chipActive]}>
              <Text style={[styles.chipText, scenario === s.id && { color: COLORS.textInverse }]}>{s.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Goa Hub</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {districts.map((d) => (
            <Pressable key={d.name} onPress={() => setDistrict(d.name)} style={[styles.chip, district === d.name && styles.chipActive]}>
              <Text style={[styles.chipText, district === d.name && { color: COLORS.textInverse }]}>{demoPlace(d.name)}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {scenario === 'patrol_increase' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.muted}>Add officers:</Text>
            {[5, 10, 15, 25, 40].map((n) => (
              <Pressable key={n} onPress={() => setAddedOfficers(n)} style={[styles.chip, addedOfficers === n && styles.chipActive]}>
                <Text style={[styles.chipText, addedOfficers === n && { color: COLORS.textInverse }]}>+{n}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.muted}>Trials:</Text>
          {[100, 200, 400].map((n) => (
            <Pressable key={n} onPress={() => setNumSims(n)} style={[styles.chip, numSims === n && styles.chipActive]}>
              <Text style={[styles.chipText, numSims === n && { color: COLORS.textInverse }]}>{n}</Text>
            </Pressable>
          ))}
        </View>

        <PrimaryButton
          title="Run Monte Carlo Simulation"
          icon={<Play size={14} color={COLORS.textInverse} />}
          onPress={() => runMutation.mutate()}
          loading={runMutation.isPending}
          disabled={!district}
        />
        {runMutation.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(runMutation.error)}</Text>}
      </Card>

      {result && (
        <Card style={{ gap: 10 }}>
          <SectionTitle title={`${demoPlace(result.district)} Results`} subtitle={`${result.num_simulations} trials`} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Card style={{ flex: 1, alignItems: 'center' }}><Text style={styles.muted}>Median Reduction</Text><Text style={[styles.big, { color: COLORS.sevLow }]}>{result.reduction.p50_pct.toFixed(1)}%</Text></Card>
            <Card style={{ flex: 1, alignItems: 'center' }}><Text style={styles.muted}>Before/day</Text><Text style={styles.big}>{result.baseline.crimes_per_day.toFixed(1)}</Text></Card>
            <Card style={{ flex: 1, alignItems: 'center' }}><Text style={styles.muted}>After/day</Text><Text style={[styles.big, { color: COLORS.accentBlue }]}>{result.projected.crimes_per_day.toFixed(1)}</Text></Card>
          </View>
          {Object.keys(result.baseline.by_type).slice(0, 6).map((t) => (
            <View key={t} style={styles.rowBetween}>
              <Text style={styles.body}>{crimeTypeLabel(t)}</Text>
              <Text style={styles.muted}>{result.baseline.by_type[t]?.toFixed(1)} â†’ {result.projected.by_type[t]?.toFixed(1)}/d</Text>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  label: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgPrimary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  big: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '800', marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, paddingTop: 6 },
  body: { color: COLORS.textPrimary, fontSize: 12 },
  muted: { color: COLORS.textMuted, fontSize: 11 },
})
