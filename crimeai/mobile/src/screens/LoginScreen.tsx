import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { CheckCircle2, Eye, EyeOff, Server, Shield, Wifi, XCircle } from 'lucide-react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Card, PrimaryButton } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { authApi, getErrorMessage } from '@/services'
import { useAuthStore } from '@/store/auth'
import { useServerStore } from '@/store/server'

const REMEMBER_EMAIL_KEY = 'goatrail-login-email'

export type AuthStackParamList = {
  Login: undefined
  RequestAccess: undefined
}

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@crimeai.example' },
  { label: 'Police', email: 'police@crimeai.example' },
  { label: 'Analyst', email: 'analyst@crimeai.example' },
]

export default function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Login'>) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showServerConfig, setShowServerConfig] = useState(false)
  const serverUrl = useServerStore((s) => s.serverUrl)
  const setServerUrl = useServerStore((s) => s.setServerUrl)
  const resetServerUrl = useServerStore((s) => s.resetServerUrl)
  const [draftUrl, setDraftUrl] = useState(serverUrl)
  const [connStatus, setConnStatus] = useState<{ ok: boolean; msg: string } | null>(null)
  const setSession = useAuthStore((s) => s.setSession)

  useEffect(() => {
    setDraftUrl(serverUrl)
  }, [serverUrl])

  useEffect(() => {
    void AsyncStorage.getItem(REMEMBER_EMAIL_KEY).then((saved) => {
      if (saved) setEmail(saved)
    })
  }, [])

  const testConnection = async (target?: string) => {
    const clean = await setServerUrl(target ?? draftUrl)
    setDraftUrl(clean)
    setConnStatus(null)
    try {
      const res = await authApi.healthCheck(clean)
      setConnStatus({ ok: true, msg: `Connected Â· API v${res.version}` })
    } catch (err) {
      setConnStatus({ ok: false, msg: getErrorMessage(err) })
    }
  }

  const loginMutation = useMutation({
    mutationFn: async () => {
      await AsyncStorage.setItem(REMEMBER_EMAIL_KEY, email.trim())
      return authApi.login(email.trim(), password)
    },
    onSuccess: (session) => {
      setSession(session)
    },
  })

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Image source={require('../../assets/trail-goa.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.title}>
            Goa<Text style={{ color: COLORS.accentBlue }}>Trail</Text>
          </Text>
          <Text style={styles.subtitle}>CYBER FRAUD TRACKING &amp; PREVENTION Â· GOA</Text>
        </View>

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <Shield size={20} color={COLORS.accentBlue} />
            <Text style={styles.cardTitle}>Secure Access</Text>
            <Text style={styles.cardSub}>Connects directly to your computer&apos;s backend</Text>
          </View>

          <Text style={styles.label}>Official Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="admin@crimeai.example"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <View style={styles.demoRow}>
            {DEMO_ACCOUNTS.map((acc) => (
              <Pressable key={acc.email} onPress={() => setEmail(acc.email)} style={styles.demoChip}>
                <Text style={styles.demoText}>{acc.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Password</Text>
          <View style={styles.pwWrap}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry={!showPassword}
              style={[styles.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
            />
            <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
              {showPassword ? <EyeOff size={18} color={COLORS.textMuted} /> : <Eye size={18} color={COLORS.textMuted} />}
            </Pressable>
          </View>

          {loginMutation.isError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{getErrorMessage(loginMutation.error)}</Text>
            </View>
          )}

          <PrimaryButton
            title="Sign In"
            onPress={() => loginMutation.mutate()}
            loading={loginMutation.isPending}
            disabled={!email.trim() || password.length < 8}
            style={{ marginTop: 12 }}
          />

          <Pressable onPress={() => navigation.navigate('RequestAccess')} style={styles.linkRow}>
            <Text style={styles.linkText}>Need an account? Request Platform Access â†’</Text>
          </Pressable>
        </Card>

        <Card style={[styles.card, { marginTop: 14 }]}>
          <Pressable onPress={() => setShowServerConfig((v) => !v)} style={styles.serverToggle}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Server size={16} color={COLORS.accentCyan} />
              <View style={{ flex: 1 }}>
                <Text style={styles.serverTitle}>Backend Server</Text>
                <Text style={styles.serverUrl} numberOfLines={1}>{serverUrl}</Text>
              </View>
            </View>
            <Text style={styles.editText}>{showServerConfig ? 'Hide' : 'Configure'}</Text>
          </Pressable>

          {showServerConfig && (
            <View style={styles.serverPanel}>
              <Text style={styles.hint}>
                Use your computer&apos;s Wi-Fi IP (e.g. http://192.168.0.110:8000) for Expo Go on a phone, or http://10.0.2.2:8000 on Android Emulator.
              </Text>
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
                <PrimaryButton
                  title="Save & Test"
                  icon={<Wifi size={14} color={COLORS.textInverse} />}
                  onPress={() => void testConnection()}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Auto"
                  variant="secondary"
                  onPress={async () => {
                    const url = await resetServerUrl()
                    setDraftUrl(url)
                    void testConnection(url)
                  }}
                />
              </View>
            </View>
          )}

          {connStatus && (
            <View style={styles.connRow}>
              {connStatus.ok ? (
                <CheckCircle2 size={14} color={COLORS.sevLow} />
              ) : (
                <XCircle size={14} color={COLORS.sevHigh} />
              )}
              <Text style={{ color: connStatus.ok ? COLORS.sevLow : COLORS.sevHigh, fontSize: 12, flex: 1 }}>
                {connStatus.msg}
              </Text>
            </View>
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 20, paddingTop: 54, paddingBottom: 40 },
  brand: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 68, height: 68, marginBottom: 10 },
  title: { color: COLORS.textPrimary, fontSize: 28, fontWeight: '800' },
  subtitle: { color: COLORS.textMuted, fontSize: 11, letterSpacing: 1.4, marginTop: 4, textAlign: 'center' },
  card: { padding: 18 },
  cardHead: { alignItems: 'center', marginBottom: 16, gap: 4 },
  cardTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', letterSpacing: 0.6 },
  cardSub: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center' },
  label: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: 8,
  },
  demoRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  demoChip: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  demoText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  pwWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
  },
  eyeBtn: { padding: 12 },
  errorBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  errorText: { color: COLORS.sevHigh, fontSize: 12 },
  linkRow: { alignItems: 'center', marginTop: 14 },
  linkText: { color: COLORS.accentBlue, fontSize: 12, fontWeight: '600' },
  serverToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  serverTitle: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '600' },
  serverUrl: { color: COLORS.textMuted, fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  editText: { color: COLORS.accentBlue, fontSize: 12, fontWeight: '600' },
  serverPanel: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.borderSubtle },
  hint: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16, marginBottom: 8 },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
})
