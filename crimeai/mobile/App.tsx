import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NavigationContainer, DarkTheme } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Bell, Grid, Landmark, LayoutDashboard, Map, Network } from 'lucide-react-native'
import CyberFraudChatbot from '@/components/CyberFraudChatbot'
import LineWavesBackground from '@/components/LineWavesBackground'
import { Loader } from '@/components/ui'
import { useWebSocket } from '@/hooks/useWebSocket'
import { COLORS } from '@/lib/theme'
import AdminScreen from '@/screens/AdminScreen'
import AlertsScreen from '@/screens/AlertsScreen'
import BanksScreen from '@/screens/BanksScreen'
import CaseListScreen from '@/screens/CaseListScreen'
import CyberMapScreen from '@/screens/CyberMapScreen'
import DashboardScreen from '@/screens/DashboardScreen'
import DossierScreen from '@/screens/DossierScreen'
import EvidenceScreen from '@/screens/EvidenceScreen'
import FIRScreen from '@/screens/FIRScreen'
import IntegrationsScreen from '@/screens/IntegrationsScreen'
import IntelScreen from '@/screens/IntelScreen'
import LinkAnalysisScreen from '@/screens/LinkAnalysisScreen'
import LoginScreen, { type AuthStackParamList } from '@/screens/LoginScreen'
import MoreScreen from '@/screens/MoreScreen'
import PatrolScreen from '@/screens/PatrolScreen'
import ProfileScreen from '@/screens/ProfileScreen'
import RequestAccessScreen from '@/screens/RequestAccessScreen'
import SimulationScreen from '@/screens/SimulationScreen'
import SwarmScreen from '@/screens/SwarmScreen'
import { useAlertsStore } from '@/store/alerts'
import { useAuthStore } from '@/store/auth'
import { useServerStore } from '@/store/server'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
})

const AuthStack = createNativeStackNavigator<AuthStackParamList>()
const AppStack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()

const NAV_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.bgScreen,
    card: COLORS.bgSecondary,
    text: COLORS.textPrimary,
    border: COLORS.borderSubtle,
    primary: COLORS.accentBlue,
  },
}

function MainTabs() {
  const hasRole = useAuthStore((s) => s.hasRole)
  const unread = useAlertsStore((s) => s.unreadCount)
  const isAnalyst = hasRole('analyst')

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.bgSecondary },
        headerTintColor: COLORS.textPrimary,
        sceneStyle: { backgroundColor: COLORS.bgScreen },
        tabBarStyle: {
          backgroundColor: COLORS.bgSecondary,
          borderTopColor: COLORS.borderSubtle,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.accentBlue,
        tabBarInactiveTintColor: COLORS.textMuted,
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'GoaTrail', tabBarLabel: 'Dashboard', tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }}
      />
      {isAnalyst && (
        <Tab.Screen
          name="CyberMap"
          component={CyberMapScreen}
          options={{ title: 'Goa Cyber Map', tabBarLabel: 'Goa Map', tabBarIcon: ({ color, size }) => <Map color={color} size={size} /> }}
        />
      )}
      {isAnalyst && (
        <Tab.Screen
          name="Links"
          component={LinkAnalysisScreen}
          options={{ title: 'Link Analysis', tabBarLabel: 'Links', tabBarIcon: ({ color, size }) => <Network color={color} size={size} /> }}
        />
      )}
      {isAnalyst && (
        <Tab.Screen
          name="Banks"
          component={BanksScreen}
          options={{ title: 'Banks & ₹5L Triage', tabBarLabel: 'Banks', tabBarIcon: ({ color, size }) => <Landmark color={color} size={size} /> }}
        />
      )}
      {!isAnalyst && (
        <Tab.Screen
          name="Alerts"
          component={AlertsScreen}
          options={{
            title: 'Alerts',
            tabBarBadge: unread > 0 ? unread : undefined,
            tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />,
          }}
        />
      )}
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{ title: 'All Modules', tabBarLabel: 'More', tabBarIcon: ({ color, size }) => <Grid color={color} size={size} /> }}
      />
    </Tab.Navigator>
  )
}

function AuthenticatedNavigator() {
  useWebSocket()
  return (
    <>
      <AppStack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.bgSecondary },
          headerTintColor: COLORS.textPrimary,
          contentStyle: { backgroundColor: COLORS.bgScreen },
        }}
      >
        <AppStack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
        <AppStack.Screen name="CaseList" component={CaseListScreen} options={{ title: 'Goa Cyber Cases' }} />
        <AppStack.Screen name="Dossier" component={DossierScreen} options={{ title: 'Case Dossier' }} />
        <AppStack.Screen name="FIR" component={FIRScreen} options={{ title: 'FIR Analysis & Scan' }} />
        <AppStack.Screen name="Evidence" component={EvidenceScreen} options={{ title: 'Supporting Evidence' }} />
        <AppStack.Screen name="Intel" component={IntelScreen} options={{ title: 'Intelligence' }} />
        <AppStack.Screen name="Alerts" component={AlertsScreen} options={{ title: 'Live Alerts' }} />
        <AppStack.Screen name="Patrol" component={PatrolScreen} options={{ title: 'Goa Patrol Routes' }} />
        <AppStack.Screen name="Swarm" component={SwarmScreen} options={{ title: 'Swarm Simulator' }} />
        <AppStack.Screen name="Simulation" component={SimulationScreen} options={{ title: 'What-If Simulation' }} />
        <AppStack.Screen name="Integrations" component={IntegrationsScreen} options={{ title: 'Integrations' }} />
        <AppStack.Screen name="Admin" component={AdminScreen} options={{ title: 'Admin Panel' }} />
        <AppStack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile & Server' }} />
      </AppStack.Navigator>
      <CyberFraudChatbot />
    </>
  )
}

function RootRouter() {
  const hydrated = useServerStore((s) => s.hydrated)
  const hydrate = useServerStore((s) => s.hydrate)
  const token = useAuthStore((s) => s.accessToken)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  if (!hydrated) return <Loader label="Initializing GoaTrail Mobile…" />

  return (
    <NavigationContainer theme={NAV_THEME}>
      {token ? (
        <AuthenticatedNavigator />
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.bgSecondary },
            headerTintColor: COLORS.textPrimary,
            contentStyle: { backgroundColor: COLORS.bgScreen },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <AuthStack.Screen name="RequestAccess" component={RequestAccessScreen} options={{ title: 'Request Access' }} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  )
}

export default function App() {
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#000000' }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <LineWavesBackground
          color1="#ffffff"
          color2="#d4d4d4"
          color3="#8a8a8a"
          speed={0.3}
          lineCount={72}
          lineWidth={1.3}
          highlight={1}
          warpIntensity={1}
          rotation={-33}
          opacity={0.44}
        />
        <RootRouter />
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
