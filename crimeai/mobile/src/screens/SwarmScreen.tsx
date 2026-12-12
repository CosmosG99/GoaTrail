import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useRoute } from '@react-navigation/native'
import GoaLeafletMap, { type MapMarkerItem } from '@/components/GoaLeafletMap'
import { Badge, Card, Loader, SectionTitle } from '@/components/ui'
import { demoPlace, demoPoint } from '@/lib/cyberDemo'
import { NODE_COLORS } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { intelApi } from '@/services'
import { crimeTypeLabel } from '@/utils'

export default function SwarmScreen() {
  const route = useRoute<{ key: string; name: string; params?: { id?: string } }>()
  const seeds = useQuery({ queryKey: ['swarm', 'seeds'], queryFn: intelApi.swarmSeeds })
  const [chosenId, setChosenId] = useState<string | undefined>(route?.params?.id)
  const crimeId = chosenId ?? seeds.data?.[0]?.crime_id
  const [days, setDays] = useState(14)
  const [patrols, setPatrols] = useState(4)
  const [freeze, setFreeze] = useState(true)

  const sim = useQuery({
    queryKey: ['swarm', crimeId, days, patrols, freeze],
    queryFn: () => intelApi.swarm(crimeId!, { days, patrols, freeze }),
    enabled: !!crimeId,
  })

  const markers = useMemo<MapMarkerItem[]>(() => {
    if (!sim.data) return []
    const caseMarkers = sim.data.cases.map((c) => {
      const pt = demoPoint(c.lat, c.lng)
      return {
        lat: pt[0],
        lng: pt[1],
        color: c.id === sim.data!.seed_case.id ? COLORS.accentPurple : COLORS.accentBlue,
        radius: c.id === sim.data!.seed_case.id ? 7 : 5,
        title: `${c.case_number} Â· ${crimeTypeLabel(c.type)}`,
        subtitle: demoPlace(c.district),
      }
    })
    const postMarkers = sim.data.patrol_posts.map((p, i) => {
      const pt = demoPoint(p.lat, p.lng)
      return {
        lat: pt[0],
        lng: pt[1],
        color: COLORS.sevLow,
        labelNumber: i + 1,
        title: `Cyber Response Post #${i + 1}`,
        subtitle: 'Goa intervention unit',
      }
    })
    return [...caseMarkers, ...postMarkers]
  }, [sim.data])

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(seeds.data ?? []).map((s) => (
          <Pressable key={s.crime_id} onPress={() => setChosenId(s.crime_id)} style={[styles.chip, s.crime_id === crimeId && styles.chipActive]}>
            <Text style={[styles.chipText, s.crime_id === crimeId && { color: COLORS.textInverse }]}>{s.identifier} ({s.cases})</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Card style={{ gap: 10 }}>
        <SectionTitle title="Intervention Levers" subtitle="Simulate cyber-fraud network futures across Goa" />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[7, 14, 30].map((d) => (
            <Pressable key={d} onPress={() => setDays(d)} style={[styles.chip, days === d && styles.chipActive]}>
              <Text style={[styles.chipText, days === d && { color: COLORS.textInverse }]}>{d}d</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setFreeze((v) => !v)} style={[styles.chip, { marginLeft: 'auto' }, freeze && { backgroundColor: COLORS.accentPurple, borderColor: COLORS.accentPurple }]}>
            <Text style={[styles.chipText, freeze && { color: COLORS.textInverse }]}>Freeze Money Trail: {freeze ? 'ON' : 'OFF'}</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.muted}>Patrols:</Text>
          {[0, 2, 4, 8].map((p) => (
            <Pressable key={p} onPress={() => setPatrols(p)} style={[styles.chip, patrols === p && styles.chipActive]}>
              <Text style={[styles.chipText, patrols === p && { color: COLORS.textInverse }]}>{p}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {sim.isLoading || !sim.data ? (
        <Loader label="Simulating 300 Goa futuresâ€¦" />
      ) : (
        <>
          <GoaLeafletMap
            height={280}
            markers={markers}
            heatPoints={sim.data.heat.map((h) => [...demoPoint(h.lat, h.lng), h.w])}
            fitBounds
          />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.muted}>No Action</Text>
              <Text style={[styles.big, { color: COLORS.sevHigh }]}>{Math.round(sim.data.outlook.p_hit_baseline * 100)}%</Text>
            </Card>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.muted}>Prevented</Text>
              <Text style={[styles.big, { color: COLORS.sevLow }]}>âˆ’{sim.data.outlook.prevented_pct}%</Text>
            </Card>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.muted}>With Action</Text>
              <Text style={[styles.big, { color: COLORS.accentBlue }]}>{Math.round(sim.data.outlook.p_hit_intervention * 100)}%</Text>
            </Card>
          </View>

          <Card style={{ gap: 6 }}>
            <Text style={styles.title}>
              Likely Goa Hub: {sim.data.outlook.likely_district ? demoPlace(sim.data.outlook.likely_district) : 'â€”'} Â· Peak {String(sim.data.outlook.peak_hour_ist).padStart(2, '0')}:00 IST
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {sim.data.agents.map((a) => (
                <Badge
                  key={a.id}
                  label={`${a.label} Â· ${Math.round(a.share * 100)}%${a.frozen ? ' (frozen)' : ''}`}
                  color={a.frozen ? COLORS.accentPurple : NODE_COLORS[a.kind] ?? COLORS.accentBlue}
                />
              ))}
            </View>
          </Card>
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgSecondary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  title: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  muted: { color: COLORS.textMuted, fontSize: 11 },
  big: { fontSize: 22, fontWeight: '800', marginTop: 2 },
})
