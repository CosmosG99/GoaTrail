import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Card, PrimaryButton } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { authApi, getErrorMessage } from '@/services'
import type { AuthStackParamList } from './LoginScreen'

const ROLES = ['police', 'analyst', 'readonly'] as const

export default function RequestAccessScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'RequestAccess'>) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [badgeNumber, setBadgeNumber] = useState('')
  const [department, setDepartment] = useState('Goa Cyber Crime Cell')
  const [role, setRole] = useState<(typeof ROLES)[number]>('police')
  const [submittedMsg, setSubmittedMsg] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      authApi.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        badge_number: badgeNumber.trim() || undefined,
        department: department.trim() || undefined,
        requested_role: role,
      }),
    onSuccess: (res) => {
      setSubmittedMsg(res.message || 'Access request submitted for administrator approval.')
    },
  })

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Card style={{ padding: 18 }}>
        <Text style={styles.title}>Request GoaTrail Access</Text>
        <Text style={styles.sub}>New accounts remain pending until approved by an administrator.</Text>

        {submittedMsg ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{submittedMsg}</Text>
            <PrimaryButton title="Back to Sign In" onPress={() => navigation.goBack()} style={{ marginTop: 14 }} />
          </View>
        ) : (
          <>
            <Text style={styles.label}>Full Name</Text>
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Inspector ..." placeholderTextColor={COLORS.textMuted} style={styles.input} />

            <Text style={styles.label}>Official Email</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="officer@goapolice.gov.in" placeholderTextColor={COLORS.textMuted} style={styles.input} />

            <Text style={styles.label}>Password (min 10 chars, mixed case + digit)</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢" placeholderTextColor={COLORS.textMuted} style={styles.input} />

            <Text style={styles.label}>Badge Number (optional)</Text>
            <TextInput value={badgeNumber} onChangeText={setBadgeNumber} placeholder="GA-CC-104" placeholderTextColor={COLORS.textMuted} style={styles.input} />

            <Text style={styles.label}>Unit / Department</Text>
            <TextInput value={department} onChangeText={setDepartment} placeholderTextColor={COLORS.textMuted} style={styles.input} />

            <Text style={styles.label}>Requested Role</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {ROLES.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  style={[styles.roleChip, role === r && styles.roleChipActive]}
                >
                  <Text style={[styles.roleText, role === r && { color: COLORS.textInverse }]}>{r}</Text>
                </Pressable>
              ))}
            </View>

            {mutation.isError && <Text style={styles.errText}>{getErrorMessage(mutation.error)}</Text>}

            <PrimaryButton
              title="Submit Access Request"
              onPress={() => mutation.mutate()}
              loading={mutation.isPending}
              disabled={!fullName.trim() || !email.trim() || password.length < 10}
              style={{ marginTop: 8 }}
            />
            <Pressable onPress={() => navigation.goBack()} style={{ alignItems: 'center', marginTop: 14 }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>Cancel</Text>
            </Pressable>
          </>
        )}
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 20, paddingTop: 32 },
  title: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700' },
  sub: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, marginBottom: 14 },
  label: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 5, marginTop: 8 },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 4,
  },
  roleChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgPrimary,
  },
  roleChipActive: { backgroundColor: COLORS.accentBlue, borderColor: COLORS.accentBlue },
  roleText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  errText: { color: COLORS.sevHigh, fontSize: 12, marginTop: 6 },
  successBox: { paddingVertical: 12 },
  successText: { color: COLORS.sevLow, fontSize: 14, lineHeight: 20 },
})
