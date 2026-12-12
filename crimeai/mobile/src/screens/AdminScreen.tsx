import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Card, EmptyState, Loader, PrimaryButton } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { adminApi, getErrorMessage, insightApi, mlApi } from '@/services'
import { formatDate, roleLabel } from '@/utils'

type AdminTab = 'requests' | 'users' | 'audit' | 'ml' | 'system'

export default function AdminScreen() {
  const [tab, setTab] = useState<AdminTab>('requests')
  const qc = useQueryClient()

  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: adminApi.getStats })
  const requests = useQuery({ queryKey: ['admin', 'requests'], queryFn: () => adminApi.getAccessRequests({ account_status: 'pending' }), enabled: tab === 'requests' })
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: () => adminApi.getUsers({ limit: 50 }), enabled: tab === 'users' })
  const audits = useQuery({ queryKey: ['admin', 'audit'], queryFn: () => adminApi.getAuditLogs({ limit: 40 }), enabled: tab === 'audit' })
  const modelCard = useQuery({ queryKey: ['admin', 'model-card'], queryFn: mlApi.getModelCard, enabled: tab === 'ml' })
  const sys = useQuery({ queryKey: ['admin', 'system'], queryFn: insightApi.system, enabled: tab === 'system' })

  const approve = useMutation({
    mutationFn: adminApi.approveAccessRequest,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin'] }),
  })
  const reject = useMutation({
    mutationFn: (id: string) => adminApi.rejectAccessRequest(id, 'Rejected by admin'),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin'] }),
  })
  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => (active ? adminApi.suspendUser(id) : adminApi.reactivateUser(id)),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  })
  const triggerJob = useMutation({
    mutationFn: (job: 'hotspot' | 'cluster' | 'embed') =>
      job === 'hotspot' ? mlApi.triggerHotspotPrediction() : job === 'cluster' ? mlApi.triggerClustering() : mlApi.triggerEmbedding(),
  })

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.statRow}>
        <Card style={styles.stat}><Text style={styles.muted}>Users</Text><Text style={styles.big}>{stats.data?.total_users ?? 0}</Text></Card>
        <Card style={styles.stat}><Text style={styles.muted}>Pending</Text><Text style={[styles.big, { color: COLORS.sevMedium }]}>{stats.data?.pending_requests ?? 0}</Text></Card>
        <Card style={styles.stat}><Text style={styles.muted}>Active</Text><Text style={[styles.big, { color: COLORS.sevLow }]}>{stats.data?.approved_users ?? 0}</Text></Card>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(['requests', 'users', 'audit', 'ml', 'system'] as AdminTab[]).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.chip, tab === t && styles.chipActive]}>
            <Text style={[styles.chipText, tab === t && { color: COLORS.textInverse }]}>{t.toUpperCase()}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {tab === 'requests' && (
        requests.isLoading ? <Loader /> : (requests.data?.items ?? []).length === 0 ? (
          <EmptyState title="No pending access requests" />
        ) : (
          (requests.data?.items ?? []).map((u) => (
            <Card key={u.id} style={{ gap: 6 }}>
              <Text style={styles.title}>{u.full_name}</Text>
              <Text style={styles.muted}>{u.email} Â· requested {u.requested_role ?? u.role}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton title="Approve" onPress={() => approve.mutate(u.id)} style={{ flex: 1, minHeight: 34, paddingVertical: 6 }} />
                <PrimaryButton title="Reject" variant="danger" onPress={() => reject.mutate(u.id)} style={{ flex: 1, minHeight: 34, paddingVertical: 6 }} />
              </View>
            </Card>
          ))
        )
      )}

      {tab === 'users' && (
        users.isLoading ? <Loader /> : (users.data?.items ?? []).map((u) => (
          <Card key={u.id} style={{ gap: 6 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{u.full_name}</Text>
              <Badge label={u.is_active ? 'Active' : 'Suspended'} color={u.is_active ? COLORS.sevLow : COLORS.sevHigh} />
            </View>
            <Text style={styles.muted}>{u.email} Â· {roleLabel(u.role)}</Text>
            <PrimaryButton
              title={u.is_active ? 'Suspend' : 'Reactivate'}
              variant={u.is_active ? 'danger' : 'secondary'}
              onPress={() => toggleActive.mutate({ id: u.id, active: Boolean(u.is_active) })}
              style={{ minHeight: 34, paddingVertical: 6 }}
            />
          </Card>
        ))
      )}

      {tab === 'audit' && (
        audits.isLoading ? <Loader /> : (audits.data?.items ?? []).map((a) => (
          <Card key={a.id} style={{ gap: 3 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{a.action}</Text>
              <Text style={styles.muted}>{formatDate(a.created_at, 'dd MMM HH:mm')}</Text>
            </View>
            <Text style={styles.muted}>{a.method} {a.path}</Text>
          </Card>
        ))
      )}

      {tab === 'ml' && (
        <Card style={{ gap: 10 }}>
          <Text style={styles.title}>ML Models &amp; Jobs</Text>
          {modelCard.data?.hotspot_model?.evaluation && (
            <Text style={styles.muted}>
              Hotspot v{modelCard.data.hotspot_model.version} Â· ROC-AUC{' '}
              {modelCard.data.hotspot_model.evaluation.roc_auc?.toFixed(3)} vs baseline{' '}
              {modelCard.data.hotspot_model.evaluation.baseline_roc_auc?.toFixed(3)}
            </Text>
          )}
          <PrimaryButton title="Run Hotspot Forecast" variant="secondary" onPress={() => triggerJob.mutate('hotspot')} loading={triggerJob.isPending} />
          <PrimaryButton title="Run DBSCAN Clustering" variant="secondary" onPress={() => triggerJob.mutate('cluster')} loading={triggerJob.isPending} />
          <PrimaryButton title="Embed Pending Cases" variant="secondary" onPress={() => triggerJob.mutate('embed')} loading={triggerJob.isPending} />
          {triggerJob.isSuccess && <Text style={{ color: COLORS.sevLow, fontSize: 12 }}>Job status: {triggerJob.data.status}</Text>}
          {triggerJob.isError && <Text style={{ color: COLORS.sevHigh, fontSize: 12 }}>{getErrorMessage(triggerJob.error)}</Text>}
        </Card>
      )}

      {tab === 'system' && (
        sys.isLoading ? <Loader /> : sys.data && (
          <Card style={{ gap: 6 }}>
            <Text style={styles.title}>System v{sys.data.version} Â· {Math.round(sys.data.uptime_seconds / 60)}m uptime</Text>
            <Text style={styles.muted}>Workers: {sys.data.workers.join(', ') || 'none'}</Text>
            <Text style={styles.muted}>Cases: {sys.data.data.cases} Â· Embedded: {sys.data.data.embedded_cases} Â· FIRs: {sys.data.data.firs}</Text>
            <Text style={styles.muted}>Embedding model: {sys.data.nlp.embedding_model}</Text>
          </Card>
        )
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  statRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center' },
  big: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '800', marginTop: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: COLORS.borderStrong, backgroundColor: COLORS.bgSecondary },
  chipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  chipText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  muted: { color: COLORS.textMuted, fontSize: 11 },
})
