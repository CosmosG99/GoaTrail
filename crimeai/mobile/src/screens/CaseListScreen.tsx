import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Badge, Card, EmptyState, Loader, PrimaryButton } from '@/components/ui'
import { demoPlace } from '@/lib/cyberDemo'
import { CRIME_TYPES } from '@/lib/palette'
import { COLORS } from '@/lib/theme'
import { crimesApi } from '@/services'
import { crimeTypeLabel, formatDate, severityColorHex, severityLabel } from '@/utils'

export default function CaseListScreen({ navigation }: { navigation: { navigate: (s: string, p?: unknown) => void } }) {
  const [offset, setOffset] = useState(0)
  const [typeFilter, setTypeFilter] = useState('')
  const [search, setSearch] = useState('')
  const limit = 30

  const { data, isLoading } = useQuery({
    queryKey: ['crimes', 'list', offset, typeFilter],
    queryFn: () => crimesApi.list({ limit, offset, ...(typeFilter ? { crime_type: typeFilter } : {}) }),
  })

  const filtered = (data?.items ?? []).filter((c) => {
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    return (
      (c.case_number ?? '').toLowerCase().includes(q) ||
      demoPlace(c.district).toLowerCase().includes(q) ||
      crimeTypeLabel(c.crime_type).toLowerCase().includes(q)
    )
  })

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Filter by case #, Goa hub, or fraud typeâ€¦"
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Pressable onPress={() => { setTypeFilter(''); setOffset(0) }} style={[styles.chip, !typeFilter && styles.chipActive]}>
          <Text style={[styles.chipText, !typeFilter && { color: COLORS.textInverse }]}>All</Text>
        </Pressable>
        {CRIME_TYPES.map((t) => (
          <Pressable key={t} onPress={() => { setTypeFilter(t); setOffset(0) }} style={[styles.chip, typeFilter === t && styles.chipActive]}>
            <Text style={[styles.chipText, typeFilter === t && { color: COLORS.textInverse }]}>{crimeTypeLabel(t)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <Loader label="Loading cyber casesâ€¦" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No cases found" description="Try clearing the filter." />
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((c) => (
            <Pressable key={c.id} onPress={() => navigation.navigate('Dossier', { id: c.id })}>
              <Card style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.caseNo}>{c.case_number ?? c.id.slice(0, 8)}</Text>
                  <Badge
                    label={severityLabel(c.severity)}
                    color={severityColorHex(c.severity >= 4 ? 'high' : c.severity === 3 ? 'medium' : 'low')}
                  />
                </View>
                <Text style={styles.type}>{crimeTypeLabel(c.crime_type)}</Text>
                <Text style={styles.meta}>
                  {demoPlace(c.district)} Â· {formatDate(c.occurred_at, 'dd MMM yyyy')} Â· {c.status.replace(/_/g, ' ')}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.rowBetween}>
        <PrimaryButton title="Previous" variant="secondary" disabled={offset === 0} onPress={() => setOffset(Math.max(0, offset - limit))} />
        <Text style={styles.meta}>Page {Math.floor(offset / limit) + 1}</Text>
        <PrimaryButton title="Next" variant="secondary" disabled={!data?.has_more} onPress={() => setOffset(offset + limit)} />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  input: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
  },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  caseNo: { color: COLORS.accentBlue, fontSize: 12, fontWeight: '700' },
  type: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  meta: { color: COLORS.textMuted, fontSize: 12 },
})
