import '../global.css';

import { Ionicons } from '@expo/vector-icons';
import { colors } from '@ripcord/ui';
import { Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProviders } from '@/features/core/data-access/app-providers';
import { RcProvider, useRc } from '@/features/ripcord/store';

export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppProviders>
          <RcProvider>
            <RootNav />
          </RcProvider>
      </AppProviders>
    </SafeAreaProvider>
  );
}

function RootNav() {
  const { onboarded, toast } = useRc();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {!onboarded ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
        </Stack>
      ) : (
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="token/[symbol]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="exit-reality/[symbol]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="emergency-exit/[symbol]" options={{ animation: 'slide_from_right', presentation: 'modal' }} />
        <Stack.Screen name="liquidity/[symbol]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="whale" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="tools" />
      </Stack>
      )}
      {toast ? (
        <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 20, right: 20, bottom: 86, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.ink }}>
          <Ionicons name="checkmark" size={15} color="#12140f" />
          <Text style={{ color: '#12140f', fontSize: 12, flex: 1 }}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}
