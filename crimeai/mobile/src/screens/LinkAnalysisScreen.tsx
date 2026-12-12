import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { FileWarning, Map as MapIcon, Network, RotateCcw, Search, Share2, X } from 'lucide-react-native'
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg'
import GoaLeafletMap, { type MapMarkerItem, type MapPolylineItem } from '@/components/GoaLeafletMap'
import { Badge, Card, EmptyState, Loader, PrimaryButton, SectionTitle } from '@/components/ui'
import { demoPlace, demoPoint } from '@/lib/cyberDemo'
import { NODE_COLORS, NODE_LABELS } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { getErrorMessage, insightApi } from '@/services'
import { useAuthStore } from '@/store/auth'
import { crimeTypeLabel, formatDate, rupees } from '@/utils'
import type { FreezePacket, GraphNode, GraphPayload } from '@/types'

interface NetworkGroup {
  rank: number
  cases: GraphNode[]
  identifiers: GraphNode[]
  districts: string[]
  score: number
  color: string
}

const NET_COLORS = ['#58a6ff', '#f85149', '#3fb950', '#d29922', '#bc8cff', '#39c5cf']

function buildNetworks(graph: GraphPayload): NetworkGroup[] {
  const adj = new Map<string, string[]>()
  for (const n of graph.nodes) adj.set(n.id, [])
  for (const l of graph.links) {
    adj.get(l.source)?.push(l.target)
    adj.get(l.target)?.push(l.source)
  }
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const visited = new Set<string>()
  const raw: Omit<NetworkGroup, 'rank' | 'color'>[] = []

  for (const n of graph.nodes) {
    if (visited.has(n.id)) continue
    const queue = [n.id]
    visited.add(n.id)
    const comp: GraphNode[] = []
    while (queue.length) {
      const id = queue.shift()!
      const node = byId.get(id)
      if (node) comp.push(node)
      for (const nb of adj.get(id) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb)
          queue.push(nb)
        }
      }
    }
    const cases = comp.filter((x) => x.type === 'crime')
    if (cases.length < 2) continue
    const identifiers = comp.filter((x) => x.type !== 'crime' && x.type !== 'series')
    const districts = [...new Set(cases.map((c) => c.district).filter((d): d is string => Boolean(d)))]
    const score = cases.length * 2 + identifiers.length * 3 + districts.length * 2
    raw.push({ cases, identifiers, districts, score })
  }

  return raw
    .sort((a, b) => b.score - a.score)
    .map((net, i) => ({ ...net, rank: i + 1, color: NET_COLORS[i % NET_COLORS.length] }))
}

export default function LinkAnalysisScreen({ navigation }: { navigation: { navigate: (s: string, p?: unknown) => void } }) {
  const overview = useQuery({ queryKey: ['graph', 'overview'], queryFn: insightApi.graphOverview })
  const canFreeze = useAuthStore((s) => s.hasRole('police'))
  const [focus, setFocus] = useState<GraphPayload | null>(null)
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [view, setView] = useState<'network' | 'map'>('network')
  const [query, setQuery] = useState('')
  const [freezePacket, setFreezePacket] = useState<FreezePacket | null>(null)

  const source = focus ?? overview.data
  const networks = useMemo(() => (source ? buildNetworks(source) : []), [source])

  const expandMutation = useMutation({
    mutationFn: (node: GraphNode) => insightApi.graphNeighbourhood(node.id, 2),
    onSuccess: (graph, node) => {
      setFocus(graph)
      setSelected(graph.nodes.find((n) => n.id === node.id) ?? node)
    },
  })

  const searchMutation = useMutation({
    mutationFn: () => insightApi.graphSearch(query.trim()),
    onSuccess: (hits) => {
      if (hits.length) expandMutation.mutate(hits[0])
    },
  })

  const freezeMutation = useMutation({
    mutationFn: (entityId: string) => insightApi.freezePacket(entityId),
    onSuccess: (pkt) => setFreezePacket(pkt),
  })

  // Layout nodes on an SVG radial canvas when viewing Network mode
  const svgLayout = useMemo(() => {
    const nodes = (source?.nodes ?? []).slice(0, 70)
    const cx = 180
    const cy = 155
    const pos = new Map<string, { x: number; y: number }>()
    nodes.forEach((n, idx) => {
      const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2
      const r = n.type === 'crime' ? 115 : 58
      pos.set(n.id, { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r })
    })
    return { nodes, pos }
  }, [source])

  const mapData = useMemo(() => {
    if (!source) return { markers: [] as MapMarkerItem[], polylines: [] as MapPolylineItem[] }
    const markers: MapMarkerItem[] = []
    const polylines: MapPolylineItem[] = []
    const at = new Map<string, [number, number]>()
    for (const n of source.nodes) {
      if (n.type === 'crime' && n.lat != null && n.lng != null) {
        const pt = demoPoint(n.lat, n.lng)
        at.set(n.id, pt)
        markers.push({
          id: n.id.split(':')[1],
          lat: pt[0],
          lng: pt[1],
          color: NODE_COLORS.crime,
          radius: 6,
          title: `${n.label} Â· ${crimeTypeLabel(n.crime_type ?? '')}`,
          subtitle: `${demoPlace(n.district)} Â· Sev ${n.severity ?? '-'}/5`,
        })
      }
    }
    for (const l of source.links) {
      const a = at.get(l.source)
      const b = at.get(l.target)
      if (a && b) polylines.push({ points: [a, b], color: '#58a6ff', weight: 2, opacity: 0.65 })
    }
    return { markers, polylines }
  }, [source])

  if (overview.isLoading) return <Loader label="Building Goa link graphâ€¦" />

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Phone, UPI ID, bank or asset ID"
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            onSubmitEditing={() => query.trim().length >= 2 && searchMutation.mutate()}
          />
        </View>
        <PrimaryButton
          title="Find"
          onPress={() => query.trim().length >= 2 && searchMutation.mutate()}
          loading={searchMutation.isPending}
          style={{ minHeight: 40 }}
        />
      </View>

      <View style={styles.modeRow}>
        <Pressable onPress={() => setView('network')} style={[styles.chip, view === 'network' && styles.chipActive]}>
          <Network size={13} color={view === 'network' ? COLORS.textInverse : COLORS.textSecondary} />
          <Text style={[styles.chipText, view === 'network' && { color: COLORS.textInverse }]}>Network</Text>
        </Pressable>
        <Pressable onPress={() => setView('map')} style={[styles.chip, view === 'map' && styles.chipActive]}>
          <MapIcon size={13} color={view === 'map' ? COLORS.textInverse : COLORS.textSecondary} />
          <Text style={[styles.chipText, view === 'map' && { color: COLORS.textInverse }]}>Goa Link Map</Text>
        </Pressable>
        {focus && (
          <Pressable onPress={() => { setFocus(null); setSelected(null) }} style={styles.chip}>
            <RotateCcw size={13} color={COLORS.textSecondary} />
            <Text style={styles.chipText}>Reset</Text>
          </Pressable>
        )}
      </View>

      {view === 'map' ? (
        <GoaLeafletMap
          height={310}
          markers={mapData.markers}
          polylines={mapData.polylines}
          fitBounds
          onMarkerPress={(crimeId) => navigation.navigate('Dossier', { id: crimeId })}
        />
      ) : (
        <Card style={{ padding: 8, alignItems: 'center' }}>
          <Svg width="100%" height={310} viewBox="0 0 360 310">
            {(source?.links ?? []).slice(0, 140).map((l, i) => {
              const p1 = svgLayout.pos.get(l.source)
              const p2 = svgLayout.pos.get(l.target)
              if (!p1 || !p2) return null
              return <Line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#334155" strokeWidth={1.1} />
            })}
            {svgLayout.nodes.map((n) => {
              const p = svgLayout.pos.get(n.id)
              if (!p) return null
              const isSel = selected?.id === n.id
              return (
                <Circle
                  key={n.id}
                  cx={p.x}
                  cy={p.y}
                  r={n.type === 'crime' ? 5 : 7}
                  fill={NODE_COLORS[n.type] ?? '#94a3b8'}
                  stroke={isSel ? '#fff' : '#0A0C10'}
                  strokeWidth={isSel ? 2 : 1}
                  onPress={() => setSelected(n)}
                />
              )
            })}
            <SvgText x={12} y={298} fill="#64748B" fontSize="10">
              Tap a node to inspect Â· {networks.length} cyber networks Â· {source?.stats.cases ?? 0} cases
            </SvgText>
          </Svg>
        </Card>
      )}

      {selected && (
        <Card style={{ borderColor: COLORS.accentBlue }}>
          <View style={styles.rowBetween}>
            <Badge label={NODE_LABELS[selected.type] ?? selected.type} color={NODE_COLORS[selected.type]} />
            <Pressable onPress={() => setSelected(null)}>
              <X size={16} color={COLORS.textMuted} />
            </Pressable>
          </View>
          <Text style={styles.selectedTitle}>{selected.label}</Text>
          {selected.type === 'crime' ? (
            <Text style={styles.muted}>
              {crimeTypeLabel(selected.crime_type ?? '')} Â· {demoPlace(selected.district)} Â· Sev {selected.severity}/5
            </Text>
          ) : (
            <Text style={styles.muted}>Linked to {selected.case_count ?? selected.size ?? 0} cyber cases</Text>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton
              title="Expand Links"
              variant="secondary"
              onPress={() => expandMutation.mutate(selected)}
              loading={expandMutation.isPending}
              style={{ flex: 1 }}
            />
            {selected.type === 'crime' && (
              <PrimaryButton
                title="Open Dossier"
                onPress={() => navigation.navigate('Dossier', { id: selected.id.split(':')[1] })}
                style={{ flex: 1 }}
              />
            )}
            {canFreeze && ['upi', 'account', 'phone'].includes(selected.type) && (
              <PrimaryButton
                title="Freeze Packet"
                variant="danger"
                icon={<FileWarning size={14} color="#FFF" />}
                onPress={() => freezeMutation.mutate(selected.id.split(':')[1])}
                loading={freezeMutation.isPending}
                style={{ flex: 1 }}
              />
            )}
          </View>
        </Card>
      )}

      <SectionTitle title="Suspected Goa Fraud Networks" subtitle="Ranked by linked cases, identifiers, and Goa hubs" />
      {networks.length === 0 ? (
        <EmptyState title="No multi-case cyber networks yet" />
      ) : (
        <View style={{ gap: 10 }}>
          {networks.map((net) => (
            <Card key={net.rank} style={{ borderLeftWidth: 3, borderLeftColor: net.color, gap: 6 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.netTitle}>Network {net.rank}</Text>
                <Badge label={`Score ${net.score}`} color={net.color} />
              </View>
              <Text style={styles.netMeta}>
                {net.cases.length} cases Â· {net.identifiers.length} identifiers
              </Text>
              <Text style={styles.muted}>{net.districts.map(demoPlace).join(' Â· ') || 'Panaji'}</Text>
              <View style={styles.idWrap}>
                {net.identifiers.slice(0, 4).map((idNode) => (
                  <Pressable
                    key={idNode.id}
                    onPress={() => {
                      setSelected(idNode)
                      expandMutation.mutate(idNode)
                    }}
                    style={styles.idPill}
                  >
                    <View style={[styles.dot, { backgroundColor: NODE_COLORS[idNode.type] }]} />
                    <Text style={styles.idText} numberOfLines={1}>{idNode.label}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          ))}
        </View>
      )}

      {freezeMutation.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(freezeMutation.error)}</Text>}

      <Modal visible={!!freezePacket} animationType="slide" transparent onRequestClose={() => setFreezePacket(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.netTitle}>Freeze / Lien Request Packet</Text>
              <Pressable onPress={() => setFreezePacket(null)}><X size={18} color={COLORS.textMuted} /></Pressable>
            </View>
            {freezePacket && (
              <ScrollView style={{ marginVertical: 10 }}>
                <Text style={styles.muted}>{freezePacket.legal_basis}</Text>
                <Text style={[styles.selectedTitle, { marginTop: 6 }]}>
                  {freezePacket.entity.identifier ?? freezePacket.entity.label} Â· {freezePacket.totals.complaints} complaints
                </Text>
                {freezePacket.totals.amount != null && (
                  <Text style={styles.muted}>Estimated exposure: {rupees.format(freezePacket.totals.amount)}</Text>
                )}
                <Text style={styles.draftText}>{freezePacket.draft}</Text>
                <Text style={[styles.muted, { marginTop: 8 }]}>
                  Districts: {freezePacket.totals.districts.map(demoPlace).join(', ')} Â· Latest {formatDate(freezePacket.totals.latest, 'dd MMM yyyy')}
                </Text>
              </ScrollView>
            )}
            {freezePacket && (
              <PrimaryButton
                title="Share Freeze Packet"
                icon={<Share2 size={14} color={COLORS.textInverse} />}
                onPress={() => void Share.share({ message: freezePacket.draft })}
              />
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 13, paddingVertical: 8 },
  modeRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
  },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectedTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 6 },
  muted: { color: COLORS.textMuted, fontSize: 12 },
  netTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  netMeta: { color: COLORS.textSecondary, fontSize: 12 },
  idWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  idPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  idText: { color: COLORS.textPrimary, fontSize: 11, fontFamily: 'monospace' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 16 },
  modalCard: { maxHeight: '85%', backgroundColor: COLORS.bgSecondary, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.borderStrong },
  draftText: { color: COLORS.textPrimary, fontSize: 12, lineHeight: 18, marginTop: 10, backgroundColor: COLORS.bgPrimary, padding: 10, borderRadius: 8 },
})
