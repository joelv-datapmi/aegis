import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@ripcord/ui';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type IconName = keyof typeof Ionicons.glyphMap;

/** Tab icon with the OpenDesign active mark: a 3dp signal dot under the focused icon. */
function TabIcon({ name, focusedName, focused, color }: { name: IconName; focusedName: IconName; focused: boolean; color: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      <Ionicons name={focused ? focusedName : name} size={21} color={color} />
      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: focused ? colors.signal : 'transparent' }} />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.ink3,
        tabBarHideOnKeyboard: true,
        // Height grows with the gesture/nav-bar inset so labels are never clipped by the system bar.
        tabBarStyle: {
          backgroundColor: colors.bg2,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          elevation: 0,
        },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 10.5, letterSpacing: 0.2, marginTop: 1 },
        sceneStyle: { backgroundColor: colors.bg },
        animation: 'fade',
      }}>
      <Tabs.Screen name="overview" options={{ title: 'Overview', tabBarAccessibilityLabel: 'Overview', tabBarIcon: ({ color, focused }) => <TabIcon name="home-outline" focusedName="home" focused={focused} color={color as string} /> }} />
      <Tabs.Screen name="portfolio" options={{ title: 'Portfolio', tabBarAccessibilityLabel: 'Portfolio', tabBarIcon: ({ color, focused }) => <TabIcon name="pie-chart-outline" focusedName="pie-chart" focused={focused} color={color as string} /> }} />
      <Tabs.Screen name="intelligence" options={{ title: 'Intelligence', tabBarAccessibilityLabel: 'Intelligence', tabBarIcon: ({ color, focused }) => <TabIcon name="compass-outline" focusedName="compass" focused={focused} color={color as string} /> }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarAccessibilityLabel: 'Wallet', tabBarIcon: ({ color, focused }) => <TabIcon name="wallet-outline" focusedName="wallet" focused={focused} color={color as string} /> }} />
    </Tabs>
  );
}
