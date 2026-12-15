import { Ionicons } from '@expo/vector-icons';
import { colors } from '@ripcord/ui';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.ink4,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: 'rgba(16,17,16,0.97)',
          borderTopColor: colors.line,
          height: 64,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '500' },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen name="overview" options={{ title: 'Overview', tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="portfolio" options={{ title: 'Portfolio', tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'pie-chart' : 'pie-chart-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="intelligence" options={{ title: 'Intelligence', tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'compass' : 'compass-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'wallet' : 'wallet-outline'} size={size} color={color as string} /> }} />
    </Tabs>
  );
}
