import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Layers, List, MapPin } from 'lucide-react-native'
import GoaLeafletMap from '@/components/GoaLeafletMap'
import { Card, Loader, PrimaryButton } from '@/components/ui'
import { demoPlace, demoPoint, sourcePoint } from '@/lib/cyberDemo'
import { CRIME_TYPES, crimeMapCategory } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { crimesApi, mlApi } from '@/services'
import { crimeTypeLabel, formatNumber } from '@/utils'

export default function CyberMapScreen({ navigation }: { navigation: { navigate: (s: string, p?: unknown) => void } }) {
  const [showHeat, setShowHeat] = useState(true)
  const [showMarkers, setShowMarkers] = useState(true)
  const [showClusters, setShowClusters] = useState(false)
  const [selectedType, setSelectedType] = useState('')
  const [tapped, setTapped] = useState<{ lat: number; lng: number } | null>(null)

  const heatmap = useQuery({
    queryKey: ['crimes', 'heatmap', selectedType],
    queryFn: () => crimesApi.heatmap(selectedType ? { crime_type: selectedType } : undefined),
  })
  const crimes = useQuery({
    queryKey: ['crimes', 'map', selectedType],
    queryFn: () => crimesApi.list({ limit: 350, ...(selectedType ? { crime_type: selectedType } : {}) }),
  })
  const clusters = useQuery({
    queryKey: ['ml', 'clusters'],
    queryFn: mlApi.getClusters,
    staleTime: 600_000,
  })
  const nearby = useQuery({
    queryKey: ['crimes', 'nearby', tapped],
    queryFn: () => (tapped ? crimesApi.nearby(tapped.lat, tapped.lng, 1.5, { limit: 15 }) : Promise.resolve([])),
    enabled: !!tapped,
  })

  const heatPoints = useMemo<[number, number, number][]>(() => {
    if (!showHeat) return []
    return (heatmap.data ?? []).map((p) => [...demoPoint(p.lat, p.lng), p.weight])
  }, [heatmap.data, showHeat])

  const markers = useMemo(() => {
    if (!showMarkers) return []
    return (crimes.data?.items ?? []).map((c) => {
      const [lat, lng] = demoPoint(c.latitude, c.longitude)
      const { label, color } = crimeMapCategory(c.crime_type)
      return {
        id: c.id,
        lat,
        lng,
        color,
        title: label,
        subtitle: `${demoPlace(c.district)} Â· Sev ${c.severity}/5 Â· ${c.case_number ?? ''}`,
      }
    })
  }, [crimes.data, showMarkers])

  const circles = useMemo(() => {
    if (!showClusters) return []
    return (clusters.data?.data?.clusters ?? []).map((cl) => {
      const [lat, lng] = demoPoint(cl.centroid_lat, cl.centroid_lng)
      return {
        lat,
        lng,
        radiusMeters: Math.max(450, cl.size * 120),
        color: COLORS.accentBlue,
        title: `Cluster ${cl.cluster_id} Â· ${cl.size} cases Â· ${crimeTypeLabel(cl.dominant_crime_type)}`,
      }
    })
  }, [clusters.data, showClusters])

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.topActions}>
        <Text style={styles.countText}>{formatNumber(crimes.data?.total ?? 0)} Goa cyber cases</Text>
        <PrimaryButton
          title="Case List"
          variant="secondary"
          icon={<List size={14} color="#FFF" />}
          onPress={() => navigation.navigate('CaseList')}
          style={{ minHeight: 34, paddingVertical: 6 }}
        />
      </View>

      <View style={styles.layerRow}>
        {[
          { label: 'Heatmap', active: showHeat, toggle: () => setShowHeat((v) => !v) },
          { label: 'Markers', active: showMarkers, toggle: () => setShowMarkers((v) => !v) },
          { label: 'Clusters', active: showClusters, toggle: () => setShowClusters((v) => !v) },
        ].map((l) => (
          <Pressable key={l.label} onPress={l.toggle} style={[styles.chip, l.active && styles.chipActive]}>
            <Layers size={12} color={l.active ? COLORS.textInverse : COLORS.textSecondary} />
            <Text style={[styles.chipText, l.active && { color: COLORS.textInverse }]}>{l.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Pressable onPress={() => setSelectedType('')} style={[styles.chip, !selectedType && styles.chipActive]}>
          <Text style={[styles.chipText, !selectedType && { color: COLORS.textInverse }]}>All Cyber Frauds</Text>
        </Pressable>
        {CRIME_TYPES.map((t) => (
          <Pressable key={t} onPress={() => setSelectedType(t)} style={[styles.chip, selectedType === t && styles.chipActive]}>
            <Text style={[styles.chipText, selectedType === t && { color: COLORS.textInverse }]}>{crimeTypeLabel(t)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {crimes.isLoading ? (
        <Loader label="Loading Goa mapâ€¦" />
      ) : (
        <GoaLeafletMap
          height={390}
          heatPoints={heatPoints}
          markers={markers}
          circles={circles}
          onMapTap={(lat, lng) => {
            const [sLat, sLng] = sourcePoint(lat, lng)
            setTapped({ lat: sLat, lng: sLng })
          }}
          onMarkerPress={(id) => navigation.navigate('Dossier', { id })}
        />
      )}

      <Text style={styles.hint}>Tap any marker to open its Dossier, or tap anywhere on Goa to inspect nearby cases (1.5 km).</Text>

      {tapped && (
        <Card>
          <View style={styles.topActions}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} color={COLORS.accentBlue} />
              <Text style={styles.nearbyTitle}>Nearby Cases (1.5 km)</Text>
            </View>
            <Pressable onPress={() => setTapped(null)}>
              <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>Clear</Text>
            </Pressable>
          </View>
          {nearby.isLoading ? (
            <Text style={styles.hint}>Searching nearbyâ€¦</Text>
          ) : (nearby.data ?? []).length === 0 ? (
            <Text style={styles.hint}>No cases within 1.5 km of this Goa point.</Text>
          ) : (
            <View style={{ gap: 8, marginTop: 8 }}>
              {(nearby.data ?? []).map((c) => (
                <Pressable key={c.id} onPress={() => navigation.navigate('Dossier', { id: c.id })} style={styles.nearbyRow}>
                  <Text style={styles.nearbyType}>{crimeTypeLabel(c.crime_type)}</Text>
                  <Text style={styles.hint}>{demoPlace(c.district)} Â· Sev {c.severity}/5 Â· {c.case_number ?? c.id.slice(0, 8)}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  topActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  layerRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
  },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  hint: { color: COLORS.textMuted, fontSize: 11 },
  nearbyTitle: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  nearbyRow: { paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.borderSubtle },
  nearbyType: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
})
