import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  Bell, FileText, FlaskConical, Landmark, Navigation, Orbit, Plug, Radar, ShieldCheck, User,
} from 'lucide-react-native'
import { Card } from '@/components/ui'
import { COLORS } from '@/lib/theme'
import { useAuthStore } from '@/store/auth'
import type { UserRole } from '@/types'

interface NavItem {
  route: string
  title: string
  sub: string
  icon: typeof Bell
  minRole: UserRole
}

const ITEMS: NavItem[] = [
  { route: 'FIR', title: 'FIR Analysis & Scan', sub: 'Submit FIR, camera OCR, voice transcription, AI briefs', icon: FileText, minRole: 'analyst' },
  { route: 'Evidence', title: 'Supporting Evidence', sub: 'Upload & SHA-256 seal receipts, search OCR text', icon: ShieldCheck, minRole: 'readonly' },
  { route: 'Intel', title: 'Intelligence', sub: 'Fraud rings, BNSS custody clocks, daily briefing PDF', icon: Radar, minRole: 'analyst' },
  { route: 'Alerts', title: 'Alerts', sub: 'Live WebSocket cyber alerts & resolution', icon: Bell, minRole: 'readonly' },
  { route: 'Patrol', title: 'Patrol Routes', sub: 'Goa cyber patrol routes on OpenStreetMap / OSRM', icon: Navigation, minRole: 'police' },
  { route: 'Swarm', title: 'Swarm Simulator', sub: '300 simulated futures with patrol & freeze levers', icon: Orbit, minRole: 'analyst' },
  { route: 'Simulation', title: 'What-If Simulation', sub: 'Monte Carlo hub intervention modeling', icon: FlaskConical, minRole: 'analyst' },
  { route: 'Integrations', title: 'Integrations', sub: 'CCTNS, NCRP 1930, e-Sakshya imports', icon: Plug, minRole: 'analyst' },
  { route: 'Banks', title: 'Banks & â‚¹5L AI Triage', sub: 'Prioritised â‰¥ â‚¹5 Lakh vs < â‚¹5 Lakh scams', icon: Landmark, minRole: 'analyst' },
  { route: 'Admin', title: 'Admin Panel', sub: 'Approvals, users, audit logs, ML training', icon: ShieldCheck, minRole: 'admin' },
  { route: 'Profile', title: 'Profile & Server Settings', sub: 'Account details, computer IP config & logout', icon: User, minRole: 'readonly' },
]

export default function MoreScreen({ navigation }: { navigation: { navigate: (s: string) => void } }) {
  const hasRole = useAuthStore((s) => s.hasRole)
  const visible = ITEMS.filter((item) => hasRole(item.minRole))

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      {visible.map(({ route, title, sub, icon: Icon }) => (
        <Pressable key={route} onPress={() => navigation.navigate(route)}>
          <Card style={styles.row}>
            <View style={styles.iconBox}>
              <Icon size={18} color={COLORS.accentBlue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.sub}>{sub}</Text>
            </View>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgScreen },
  scroll: { padding: 14, gap: 10, paddingBottom: 110 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  sub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
})
