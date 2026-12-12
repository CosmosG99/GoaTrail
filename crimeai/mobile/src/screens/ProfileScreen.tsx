import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, LogOut, Server, Wifi, XCircle } from 'lucide-react-native'
import { Badge, Card, PrimaryButton, SectionTitle } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { authApi, getErrorMessage } from '@/services'
import { useAuthStore } from '@/store/auth'
import { useServerStore } from '@/store/server'
import { roleLabel } from '@/utils'

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user)
  const clearSession = useAuthStore((s) => s.clearSession)
  const serverUrl = useServerStore((s) => s.serverUrl)
  const setServerUrl = useServerStore((s) => s.setServerUrl)
  const resetServerUrl = useServerStore((s) => s.resetServerUrl)
  const [draftUrl, setDraftUrl] = useState(serverUrl)
  const [connMsg, setConnMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const me = useQuery({ queryKey: ['users', 'me'], queryFn: authApi.me })
  const display = me.data ?? user

  const logout = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => clearSession(),
  })

  const logoutAll = useMutation({
    mutationFn: () => authApi.logoutEverywhere(),
    onSettled: () => clearSession(),
  })

  const saveAndTest = async (url?: string) => {
    const saved = await setServerUrl(url ?? draftUrl)
    setDraftUrl(saved)
    setConnMsg(null)
    try {
      const h = await authApi.healthCheck(saved)
      setConnMsg({ ok: true, text: `Connected Â· API v${h.version}` })
    } catch (err) {
      setConnMsg({ ok: false, text: getErrorMessage(err) })
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Card style={{ gap: 8 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.name}>{display?.full_name ?? 'User'}</Text>
          {display?.role ? <Badge label={roleLabel(display.role)} color={COLORS.accentBlue} /> : null}
        </View>
        <Text style={styles.muted}>{display?.email}</Text>
        {display?.department ? <Text style={styles.body}>Department: {display.department}</Text> : null}
        {display?.designation ? <Text style={styles.body}>Designation: {display.designation}</Text> : null}
        {display?.badge_number ? <Text style={styles.body}>Badge: {display.badge_number}</Text> : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <SectionTitle title="Computer Backend Connection" subtitle="Points to your laptop's running GoaTrail API" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Server size={14} color={COLORS.accentCyan} />
          <Text style={styles.mono}>{serverUrl}</Text>
        </View>
        <TextInput
          value={draftUrl}
          onChangeText={setDraftUrl}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://192.168.0.110:8000"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <PrimaryButton title="Save & Test" icon={<Wifi size={14} color={COLORS.textInverse} />} onPress={() => void saveAndTest()} style={{ flex: 1 }} />
          <PrimaryButton
            title="Auto"
            variant="secondary"
            onPress={async () => {
              const u = await resetServerUrl()
              setDraftUrl(u)
              void saveAndTest(u)
            }}
          />
        </View>
        {connMsg && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {connMsg.ok ? <CheckCircle2 size={14} color={COLORS.sevLow} /> : <XCircle size={14} color={COLORS.sevHigh} />}
            <Text style={{ color: connMsg.ok ? COLORS.sevLow : COLORS.sevHigh, fontSize: 12, flex: 1 }}>{connMsg.text}</Text>
          </View>
        )}
      </Card>

      <PrimaryButton title="Log Out" variant="secondary" icon={<LogOut size={15} color="#FFF" />} onPress={() => logout.mutate()} loading={logout.isPending} />
      <PrimaryButton title="Log Out Everywhere" variant="danger" onPress={() => logoutAll.mutate()} loading={logoutAll.isPending} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 14, paddingBottom: 110 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700' },
  body: { color: COLORS.textSecondary, fontSize: 13 },
  muted: { color: COLORS.textMuted, fontSize: 12 },
  mono: { color: COLORS.textPrimary, fontSize: 12, fontFamily: 'monospace' },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
})
