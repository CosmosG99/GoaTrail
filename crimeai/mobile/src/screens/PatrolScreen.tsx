import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { Zap } from 'lucide-react-native'
import GoaLeafletMap, { type MapMarkerItem, type MapPolylineItem } from '@/components/GoaLeafletMap'
import { Card, PrimaryButton, SectionTitle } from '@/components/ui'
import { useDistricts } from '@/hooks/useDistricts'
import { cyberDemoText, demoPlace, demoPoint, sourcePoint } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import { getErrorMessage, mlApi } from '@/services'
import { riskColor } from '@/utils'
import type { PatrolRoute } from '@/types'

const STRATEGIES = [
  { value: 'risk_weighted', label: 'Risk Weighted' },
  { value: 'coverage', label: 'Coverage' },
  { value: 'shortest', label: 'Shortest' },
]

export default function PatrolScreen() {
  const districts = useDistricts()
  const [district, setDistrict] = useState('Connaught Place')
  const [strategy, setStrategy] = useState('risk_weighted')
  const [checkpoints, setCheckpoints] = useState(5)
  const [patrolType, setPatrolType] = useState('vehicle')
  const [startPos, setStartPos] = useState<[number, number]>([28.6315, 77.2167])
  const [route, setRoute] = useState<PatrolRoute | null>(null)

  const optimize = useMutation({
    mutationFn: () =>
      mlApi.optimizePatrol({
        start_lat: startPos[0],
        start_lng: startPos[1],
        district,
        strategy,
        num_checkpoints: checkpoints,
        patrol_type: patrolType,
      }),
    onSuccess: (res) => setRoute(res),
  })

  const mapMarkers = useMemo<MapMarkerItem[]>(() => {
    const startGoa = demoPoint(startPos[0], startPos[1])
    const items: MapMarkerItem[] = [
      { lat: startGoa[0], lng: startGoa[1], color: COLORS.accentBlue, radius: 7, title: 'Start Position', subtitle: demoPlace(district) },
    ]
    route?.checkpoints.forEach((s, i) => {
      const pt = demoPoint(s.lat, s.lng)
      items.push({
        lat: pt[0],
        lng: pt[1],
        color: riskColor(s.risk_score),
        labelNumber: i + 1,
        title: `Stop ${i + 1}: ${cyberDemoText(s.label)}`,
        subtitle: `Risk ${Math.round(s.risk_score)}/100 Â· ${s.crime_count} incidents`,
      })
    })
    return items
  }, [route, startPos, district])

  const polylines = useMemo<MapPolylineItem[]>(() => {
    if (!route) return []
    const pts = route.road?.geometry?.length
      ? route.road.geometry.map(([lat, lng]) => demoPoint(lat, lng))
      : [demoPoint(startPos[0], startPos[1]), ...route.checkpoints.map((c) => demoPoint(c.lat, c.lng))]
    return [{ points: pts, color: COLORS.accentBlue, weight: 5, dashArray: route.road ? undefined : '8 6' }]
  }, [route, startPos])

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Card style={{ gap: 10 }}>
        <SectionTitle title="Goa Cyber Patrol Route" subtitle="Tap map to reposition start point" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {districts.map((d) => (
            <Pressable
              key={d.name}
              onPress={() => {
                setDistrict(d.name)
                setStartPos(d.center)
                setRoute(null)
              }}
              style={[styles.chip, district === d.name && styles.chipActive]}
            >
              <Text style={[styles.chipText, district === d.name && { color: COLORS.textInverse }]}>{demoPlace(d.name)}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {STRATEGIES.map((s) => (
            <Pressable key={s.value} onPress={() => setStrategy(s.value)} style={[styles.chip, { flex: 1, alignItems: 'center' }, strategy === s.value && styles.chipActive]}>
              <Text style={[styles.chipText, strategy === s.value && { color: COLORS.textInverse }]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={styles.muted}>Stops:</Text>
          {[3, 5, 8, 10].map((n) => (
            <Pressable key={n} onPress={() => setCheckpoints(n)} style={[styles.chip, checkpoints === n && styles.chipActive]}>
              <Text style={[styles.chipText, checkpoints === n && { color: COLORS.textInverse }]}>{n}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setPatrolType(patrolType === 'vehicle' ? 'foot' : 'vehicle')} style={[styles.chip, { marginLeft: 'auto' }]}>
            <Text style={styles.chipText}>{patrolType === 'vehicle' ? 'Vehicle' : 'Foot'}</Text>
          </Pressable>
        </View>

        <PrimaryButton
          title="Optimise Goa Patrol Route"
          icon={<Zap size={14} color={COLORS.textInverse} />}
          onPress={() => optimize.mutate()}
          loading={optimize.isPending}
        />
        {optimize.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(optimize.error)}</Text>}
      </Card>

      <GoaLeafletMap
        height={320}
        center={demoPoint(startPos[0], startPos[1])}
        zoom={12}
        markers={mapMarkers}
        polylines={polylines}
        fitBounds={!!route}
        onMapTap={(lat, lng) => setStartPos(sourcePoint(lat, lng))}
      />

      {route && (
        <Card style={{ gap: 6 }}>
          <Text style={styles.title}>{demoPlace(route.district)} Route Summary</Text>
          <Text style={styles.muted}>
            {route.road ? 'Road network (OSRM)' : 'Straight line'} Â· {route.total_distance_km.toFixed(1)} km Â· {Math.round(route.estimated_duration_minutes)} min Â· {route.checkpoints.length} stops
          </Text>
        </Card>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgPrimary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  title: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  muted: { color: COLORS.textMuted, fontSize: 12 },
})
